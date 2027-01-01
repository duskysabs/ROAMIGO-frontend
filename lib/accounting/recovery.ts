import { commandPath, isRecord, uuidPattern, type AccountingCommand, type CommandResource } from './live';

export type RecoveryRequest = { version: 1; actorId: string; resource: CommandResource; command: AccountingCommand };
export const recoveryKey = (actorId: string) => `roamigo.accounting-recovery.v1:${actorId}`;

export function parseRecovery(raw: string, actorId: string): RecoveryRequest {
  const value: unknown = JSON.parse(raw);
  if (!uuidPattern.test(actorId) || !isRecord(value) || value.version !== 1 || value.actorId !== actorId ||
      !['payments', 'assignments', 'online-payments'].includes(String(value.resource)) || !commandPath(String(value.resource), value.command)) {
    throw Error('The saved payment action could not be read. Contact support to verify its result before starting another payment action.');
  }
  return { version: 1, actorId, resource: value.resource as CommandResource, command: value.command as AccountingCommand };
}

export function readRecovery(storage: Pick<Storage, 'getItem'>, actorId: string): RecoveryRequest | null {
  const raw = storage.getItem(recoveryKey(actorId));
  return raw === null ? null : parseRecovery(raw, actorId);
}

export function saveRecovery(storage: Pick<Storage, 'getItem' | 'setItem'>, request: RecoveryRequest) {
  const raw = JSON.stringify(request);
  parseRecovery(raw, request.actorId);
  storage.setItem(recoveryKey(request.actorId), raw);
  if (storage.getItem(recoveryKey(request.actorId)) !== raw) throw Error('Recovery details could not be saved. Allow site storage and try again.');
}

export function verifiedCommandResult(command: AccountingCommand, value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  switch (command.operation) {
    case 'record': return typeof value.paymentStatus === 'string';
    case 'approve': case 'reject': return isRecord(value.payment);
    case 'retry': return typeof value.status === 'string';
    case 'reconcile': return value.reconciled === true;
    case 'expire': return value.expired === true && value.bookingCancelled === false;
  }
}

export function recoveryDestination(request: RecoveryRequest): string {
  if (request.resource === 'assignments') return '/accounting/assignments';
  if (request.command.operation === 'approve' || request.command.operation === 'reject') return '/accounting/payments?view=review';
  return `/staff/bookings/${request.command.id}`;
}
