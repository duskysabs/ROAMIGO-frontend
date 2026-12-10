'use client';
import { useEffect, useId, useState, type FormEvent } from 'react';
import Button from '@/components/ui/button';
import { parseReviewClaim, type ReviewClaim, type ReviewClaimOperation } from '@/lib/staff/review-claims';
import { formatDateTime } from '@/lib/staff/booking-reviews';
import { Modal, Panel } from './StaffUI';

export default function ReviewClaimPanel({ bookingId, claim, actorUserId, isAdmin, busy, onBusyChange, onReload }: { bookingId: string; claim: ReviewClaim; actorUserId: string; isAdmin: boolean; busy: boolean; onBusyChange: (value: boolean) => void; onReload: () => void }) {
  const [operation, setOperation] = useState<'release' | 'takeover' | null>(null);
  const formId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [needsReload, setNeedsReload] = useState(false);
  const reloadId = formId + '-reload';
  useEffect(() => {
    if (!operation && needsReload) document.getElementById(reloadId)?.focus();
  }, [operation, needsReload, reloadId]);
  const owned = claim.claimedByUserId === actorUserId;
  async function submit(action: ReviewClaimOperation, reason?: string) {
    if (busy || saving || needsReload) return;
    setSaving(true); onBusyChange(true); setError('');
    let mustReload = false;
    try {
      const response = await fetch('/api/staff/booking-reviews/' + bookingId + '/claims/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expectedVersion: claim.version, ...(reason ? { reason } : {}) }) });
      if (!response.ok || !parseReviewClaim(await response.json())) throw new Error('The action could not be confirmed. Reload to check the current handler.');
      setOperation(null); onReload();
    } catch (failure) { mustReload = true; setNeedsReload(true); setError(failure instanceof Error ? failure.message : 'Reload to check the current handler.'); }
    finally { setSaving(false); onBusyChange(mustReload); }
  }
  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    if (!operation || !reason || reason.length > 2000) return;
    void submit(operation, reason);
  }
  const handler = claim.claimedBy ? [claim.claimedBy.firstName, claim.claimedBy.lastName].join(' ') : 'Another operator';
  return <>
    <Panel title='Review handler'><div className='staff-form-pad'>
      <p>{owned ? 'You are handling this review.' : claim.claimedByUserId ? 'Handled by ' + handler + '.' : 'Unclaimed. Claim this review before updating an offer or rejecting the request.'}</p>
      {claim.claimedAt ? <p className='staff-footnote'>Claimed {formatDateTime(claim.claimedAt)}</p> : null}
      <p className='staff-footnote'>A claim coordinates Staff work. It does not reserve a vehicle or Driver. The Customer can still respond to an offer.</p>
      {error ? <p className='staff-error' role='alert'>{error}</p> : null}
      <div className='staff-action-row'>
        {needsReload ? <Button id={reloadId} className='staff-button' onClick={onReload}>Reload review</Button> : <>
          {!claim.claimedByUserId ? <Button className='staff-button' disabled={busy || saving} onClick={() => void submit('claim')}>{saving ? 'Claiming...' : 'Handle review'}</Button> : null}
          {claim.claimedByUserId && (owned || isAdmin) ? <Button variant='outline' className='staff-button' disabled={busy || saving} onClick={() => setOperation('release')}>Release review</Button> : null}
          {claim.claimedByUserId && !owned && isAdmin ? <Button className='staff-button' disabled={busy || saving} onClick={() => setOperation('takeover')}>Take over review</Button> : null}
          <Button variant='outline' className='staff-button' disabled={busy || saving} onClick={onReload}>Refresh review</Button>
        </>}
      </div>
    </div></Panel>
    {operation ? <Modal title={operation === 'takeover' ? 'Take over review' : 'Release review'} busy={saving} onClose={() => setOperation(null)} footer={<><Button type='submit' form={formId} disabled={saving || needsReload}>{saving ? 'Saving...' : operation === 'takeover' ? 'Take over review' : 'Release review'}</Button><Button type='button' variant='outline' disabled={saving} onClick={() => setOperation(null)}>Back</Button></>}>
      <form id={formId} className='staff-form-pad operations-form-stack' onSubmit={confirm}>
        <p>{operation === 'takeover' ? 'Explain why you are taking over this review from its current handler.' : 'Explain the handover so another operator can continue this review.'}</p>
        <label>Reason<textarea name='reason' required maxLength={2000} rows={4} /></label>
        {error ? <p className='staff-error' role='alert'>{error}</p> : null}
      </form>
    </Modal> : null}
  </>;
}
