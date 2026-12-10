"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Button } from '@/components/ui';
import { commandPath, isRecord, type AccountingCommand, type CommandResource } from '@/lib/accounting/live';
import { readRecovery, recoveryDestination, recoveryKey, saveRecovery, verifiedCommandResult, type RecoveryRequest } from '@/lib/accounting/recovery';

type RecoveryState = {
  ready: boolean; busy: boolean; pending: RecoveryRequest | null; error: string; revision: number;
  send: (resource: CommandResource, command: AccountingCommand) => Promise<Record<string, unknown> | null>;
  reload: () => void; clearError: () => void;
};
const RecoveryContext = createContext<RecoveryState | null>(null);

export function AccountingRecoveryProvider({ actorId, children }: { actorId: string; children: ReactNode }) {
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<RecoveryRequest | null>(null);
  const [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const lock = useRef(false);
  const reload = useCallback(() => {
    try { setPending(readRecovery(window.sessionStorage, actorId)); setError(''); setReady(true); }
    catch (failure) { setReady(false); setError(failure instanceof Error ? failure.message : 'Recovery details are unavailable. Allow site storage and reload before starting a payment action.'); }
  }, [actorId]);
  useEffect(() => {
    // Hydrate browser-only recovery after mount; commands stay blocked until read.
    const timer = window.setTimeout(reload, 0);
    return () => window.clearTimeout(timer);
  }, [reload]);

  async function send(resource: CommandResource, command: AccountingCommand) {
    if (lock.current || !ready) return null;
    lock.current = true; setBusy(true); setError('');
    let sent = false, recovering = false;
    try {
      const saved = readRecovery(window.sessionStorage, actorId);
      const request: RecoveryRequest = { version: 1, actorId, resource, command };
      if (saved && (saved.resource !== resource || JSON.stringify(saved.command) !== JSON.stringify(command))) {
        setPending(saved); throw Error('Recover the saved payment action before starting a different action.');
      }
      recovering = saved !== null;
      if (!commandPath(resource, command)) throw Error('The payment action is invalid. Review its details.');
      // Persist before the first network write, including refresh during an in-flight request.
      saveRecovery(window.sessionStorage, request);
      setPending(request);
      sent = true;
      const response = await fetch('/api/accounting/' + resource, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Recovery-Actor': actorId }, body: JSON.stringify(command), signal: AbortSignal.timeout(30_000) });
      let data: unknown;
      try { data = await response.json(); } catch { throw Error('The response was interrupted. Retry the saved action to verify its result.'); }
      if (!response.ok) {
        if (!recovering && [400, 401, 403, 404, 409, 422, 429].includes(response.status)) {
          window.sessionStorage.removeItem(recoveryKey(actorId)); setPending(null);
        }
        throw Error(isRecord(data) && typeof data.message === 'string' ? data.message : 'The payment action could not be confirmed. Retry the saved action.');
      }
      if (!verifiedCommandResult(command, data)) throw Error('The saved result could not be verified. Retry the saved action.');
      window.sessionStorage.removeItem(recoveryKey(actorId));
      if (readRecovery(window.sessionStorage, actorId)) throw Error('The result was verified, but recovery details could not be cleared. Retry the saved action before starting another.');
      setPending(null); setRevision(value => value + 1);
      return data;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : sent ? 'The result is uncertain. Retry the saved action.' : 'Recovery details could not be saved. Allow site storage and try again. No request was sent.');
      return null;
    } finally { lock.current = false; setBusy(false); }
  }
  return <RecoveryContext value={{ ready, busy, pending, error, revision, send, reload, clearError: () => setError('') }}>{children}</RecoveryContext>;
}

export function useAccountingRecovery() {
  const value = useContext(RecoveryContext);
  if (!value) throw Error('Payment actions require the signed-in operations workspace.');
  return value;
}

export function AccountingRecoveryNotice() {
  const recovery = useAccountingRecovery();
  const [notice, setNotice] = useState('');
  if (!recovery.ready && recovery.error) return <div className="mb-6"><Alert variant="danger" title="Payment actions are blocked"><p>{recovery.error}</p><Button variant="outline" onClick={recovery.reload}>Reload recovery details</Button></Alert></div>;
  if (!recovery.pending) return notice ? <div className="mb-6"><Alert variant="success">{notice}</Alert></div> : null;
  const saved = recovery.pending;
  return <div className="mb-6"><Alert variant="warning" title={recovery.busy ? 'Verifying payment action…' : 'A saved payment action needs verification'}>
    <p>The original {saved.command.operation} request is saved in this tab. Recover its result before starting another receipt, payment-support or allocation action. Nothing is retried automatically.</p>
    <p className="break-all text-sm">Reference: {saved.command.id}</p>
    <details className="mt-3"><summary>Saved request details</summary><dl className="mt-3 space-y-2">{Object.entries(saved.command.values).map(([name, value]) => <div key={name}><dt className="font-semibold capitalize">{name}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd></div>)}</dl></details>
    {recovery.error && <p>{recovery.error}</p>}
    <div className="mt-3 flex flex-wrap gap-3"><Button disabled={recovery.busy} onClick={async () => {
      const result = await recovery.send(saved.resource, saved.command);
      if (result) setNotice(saved.command.operation === 'expire' ? 'Checkout expiry verified. The booking was not cancelled.' : 'The saved action was verified. Review the current booking and allocation records for its outcome.');
    }}>{recovery.busy ? 'Verifying…' : 'Retry saved action'}</Button><Button variant="outline" href={recoveryDestination(saved)}>Open related records</Button></div>
  </Alert></div>;
}
