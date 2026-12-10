"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FormField from "@/components/ui/form-field";
import Input from "@/components/ui/input";
import Dialog from "@/components/ui/dialog";
import { Badge, PageHeading, Panel } from "@/components/staff/StaffUI";
import ReceiptBookingPicker from "./ReceiptBookingPicker";
import type { OperationsRecord } from "@/lib/operations/records";
import Textarea from "@/components/ui/textarea";
import { assignmentMessage, isRecord, parseQueue, paymentMethods, type AccountingCommand, type PendingPayment, type QueuePage, type QueueResource } from "@/lib/accounting/live";

type Action = { operation: AccountingCommand["operation"]; id: string };
const empty: QueuePage = { payments: [], assignments: [], nextCursor: null };
const money = (amount: string) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(amount));
const date = (value: string) => new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const label = (value: string) => value.replaceAll("_", " ").toLowerCase();

export default function AccountingOperations({ resource, initialBookingId, navigation }: { resource: QueueResource; initialBookingId?: string; navigation?: ReactNode }) {
  const [page, setPage] = useState<QueuePage>(empty);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [action, setAction] = useState<Action | null>(initialBookingId ? {operation:"record",id:initialBookingId} : null);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState<AccountingCommand | null>(null);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [booking, setBooking] = useState<OperationsRecord | null>(null);
  const formId = useId();
  const lock = useRef(false);
  const title = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const returnFocus = useRef(false);
  const refresh = useCallback(() => { setLoading(true); setCursor(null); setRevision(value => value + 1); }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const response = await fetch("/api/accounting/" + resource + (cursor ? "?cursor=" + cursor : ""), { cache: "no-store", signal: controller.signal });
        const data: unknown = await response.json();
        if (!response.ok) throw new Error(isRecord(data) && typeof data.message === "string" ? data.message : "The queue could not be loaded.");
        const result = parseQueue(resource, data);
        if (!controller.signal.aborted) setPage(result);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "The queue could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [resource, cursor, revision]);

  function open(next: Action) {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setBooking(null);
    setAction(next);
    setSaveError("");
    setNotice("");
  }
  async function send(command: AccountingCommand) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setSaveError("");
    try {
      const response = await fetch("/api/accounting/" + resource, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command), signal: AbortSignal.timeout(30_000),
      });
      let data: unknown;
      try { data = await response.json(); } catch { throw new Error("The response was interrupted. Retry the same action to recover its result."); }
      if (!response.ok) {
        const message = isRecord(data) && typeof data.message === "string" ? data.message : "The change could not be saved.";
        if (response.status >= 500) throw new Error(message);
        // A failed recovery does not prove that an earlier request was rolled back.
        setSaveError(message);
        return;
      }
      if (!isRecord(data) || (command.operation === "record" && typeof data.paymentStatus !== "string") ||
          ((command.operation === "approve" || command.operation === "reject") && !isRecord(data.payment)) ||
          (command.operation === "retry" && typeof data.status !== "string")) throw new Error("The saved result could not be read. Retry the same action to recover it.");
      setUncertain(null);
      returnFocus.current = true;
      setAction(null);
      setNotice(command.operation === "record" ? "Receipt recovered or recorded. Payment status: " + label(String(data.paymentStatus)) + ". Receipt entry alone does not verify funds." :
        command.operation === "reject" ? "Receipt rejected. This does not record a refund." :
        command.operation === "approve" ? "Full payment verified. " + assignmentMessage(data.assignment) : assignmentMessage(data));
      refresh();
    } catch (error) {
      setUncertain(command);
      setSaveError(error instanceof Error ? error.message : "The result is uncertain. Retry the same action to recover it.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || busy || uncertain || (action.operation === 'record' && !booking)) return;
    const data = new FormData(event.currentTarget);
    const values: Record<string, string> = {};
    if (action.operation === "record") {
      for (const key of ["method", "reference", "amount", "reason"]) values[key] = String(data.get(key) ?? "").trim();
    } else if (action.operation !== "retry") values.reason = String(data.get("reason") ?? "").trim();
    void send({ operation: action.operation, id: action.operation === "record" ? String(data.get("bookingId") ?? "").trim() : action.id, values, confirmed: true });
  }
  const disabled = busy || uncertain !== null;
  const selected = page.payments.find(row => row.id === action?.id);
  const actionLabel = action?.operation === 'record' ? 'Record receipt' : action?.operation === 'approve' ? 'Approve payment' : action?.operation === 'reject' ? 'Reject receipt' : 'Retry allocation';
  useEffect(() => {
    if (!action && !loading && returnFocus.current) {
      const previous = trigger.current;
      const target = previous?.isConnected ? previous : previous?.id ? document.getElementById(previous.id) : null;
      (target || title.current)?.focus();
      returnFocus.current = false;
    }
  }, [action, loading]);
  function closeAction() { if (!busy) { returnFocus.current = true; setAction(null); if (!uncertain) setSaveError(''); } }
  return <div className="operations-workspace accounting-workspace">
    <div ref={title} tabIndex={-1} className="outline-none"><PageHeading title={resource === "payments" ? "Payment review" : "Allocation & recovery"}
      description={resource === "payments" ? "Record full PHP receipts and verify received funds against your payment channel records." : "Review paid bookings awaiting allocation and retry after resolving resource readiness."}
      action={<Button variant="outline" onClick={refresh} disabled={loading || busy}>Refresh queue</Button>} /></div>
    {navigation}
    <Alert>Live records. Manual receipt entry records evidence; approval verifies received funds.</Alert>
    {notice && <Alert variant="success">{notice}</Alert>}
    {uncertain && !action && <Alert variant="warning" title="The last action needs verification"><p>The original request is kept. Recover its result before starting another action.</p><Button onClick={() => void send(uncertain)} disabled={busy}>{busy ? 'Recovering result...' : 'Retry same action'}</Button>{saveError && <p>{saveError}</p>}</Alert>}
    {resource === "payments" && !action && <div className="operations-action-buttons"><Button id="record-manual-receipt" disabled={busy || Boolean(uncertain)} onClick={() => open({ operation: "record", id: "" })}>Record manual receipt</Button></div>}
    {action && <Dialog title={action.operation === "record" ? "Record manual receipt" : action.operation === "retry" ? "Retry allocation" : action.operation === "approve" ? "Approve full payment" : "Reject receipt"} busy={busy} size="wide" onClose={closeAction} footer={<><Button form={formId} type="submit" disabled={disabled || (action.operation === 'record' && !booking)}>{busy ? 'Saving...' : actionLabel}</Button><Button type="button" variant="outline" disabled={busy} onClick={closeAction}>{uncertain ? 'Close review' : 'Cancel'}</Button></>}>
      {selected ? <div className="operations-selection-summary"><div className="operations-card-heading"><strong>{selected.providerReference}</strong><Badge status={selected.paymentStatus} /></div><dl className="operations-summary-fields"><div><dt>Receipt amount</dt><dd>{money(selected.amount)}</dd></div><div><dt>Method</dt><dd className="capitalize">{label(selected.paymentMethod)}</dd></div></dl><details><summary>Booking & payment references</summary><p className="operations-reference">Booking: {selected.bookingId}</p><p className="operations-reference">Payment: {selected.id}</p></details></div> : action.id && action.operation !== 'record' ? <div className="operations-selection-summary"><p>Review this booking and resource readiness before retrying allocation.</p><p className="operations-reference">Reference {action.id}</p></div> : null}
      {saveError && <div className="mt-4"><Alert variant={uncertain ? "warning" : "danger"}>{saveError}</Alert></div>}
      {uncertain && <div className="mt-4 space-y-3">
        <p className="text-sm">The server may have saved this change. Its original values are locked. Retry sends the same receipt or decision and uses the backend&apos;s duplicate protection.</p>
        <Button onClick={() => void send(uncertain)} disabled={busy}>{busy ? "Recovering result..." : "Retry same action"}</Button>
      </div>}
      <form id={formId} className="operations-command-form" onSubmit={submit}>
        <fieldset disabled={disabled} className="operations-form-stack">
          {action.operation === "record" && <>
            <ReceiptBookingPicker initialBookingId={initialBookingId} selected={booking} onSelect={setBooking} />
            <section className="operations-form-stack" aria-labelledby="receipt-evidence-heading"><h3 id="receipt-evidence-heading">Receipt evidence</h3>
            <div><label htmlFor="receipt-method" className="text-sm font-semibold">Payment method</label><select id="receipt-method" name="method" required className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground focus-visible:outline-primary">{paymentMethods.map(method => <option key={method} value={method}>{label(method)}</option>)}</select></div>
            <FormField htmlFor="receipt-reference" label="Receipt reference" hint="3 to 100 letters, digits, periods, underscores, colons, slashes or hyphens. Cash requires a receipt number."><Input id="receipt-reference" name="reference" required minLength={3} maxLength={100} /></FormField>
            <FormField htmlFor="receipt-amount" label="Full amount (PHP)" hint="Enter the exact full quote with two decimal places, for example 1200.00."><Input id="receipt-amount" name="amount" inputMode="decimal" required pattern="(?:0|[1-9][0-9]{0,9})[.][0-9]{2}" /></FormField>
            </section>
          </>}
          {action.operation !== "retry" && <FormField htmlFor="receipt-reason" label={action.operation === "record" ? "Receipt evidence note" : "Decision reason"}><Textarea id="receipt-reason" name="reason" required minLength={3} maxLength={500} rows={3} /></FormField>}
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" required className="mt-1 size-4 accent-primary" /><span>{action.operation === "approve" ? "I verified that the exact full PHP amount was received using external payment records. Approval can dispatch a driver and vehicle." : action.operation === "reject" ? "I confirm this evidence should be rejected. This action does not refund funds." : action.operation === "retry" ? "I reviewed this booking and resource readiness. Retrying can dispatch a driver and vehicle." : "I checked the booking, amount and receipt reference. This records evidence pending verification."}</span></label>
        </fieldset>
      </form>
    </Dialog>}
    {loading ? <p role="status">Loading {resource === "payments" ? "pending receipts" : "allocation requests"}...</p> :
      loadError ? <Alert variant="danger">{loadError} <Button variant="quiet" onClick={refresh}>Try again</Button></Alert> :
      <Panel title={resource === 'payments' ? 'Receipts awaiting verification' : 'Bookings awaiting allocation'} subtitle="Dates and times use Philippine time."><section aria-label={resource === "payments" ? "Pending receipts" : "Pending assignments"} className="operations-queue-list">
        {resource === "payments" ? page.payments.length ? page.payments.map(row => <PaymentRow key={row.id} row={row} disabled={action !== null || Boolean(uncertain) || busy} open={open} />) :
          <EmptyState title="No pending receipts" description="Recorded receipts awaiting verification will appear here. This is not a history of all payments." /> :
          page.assignments.length ? page.assignments.map(row => <Card className="operations-queue-card" key={row.bookingId}>
            <div className="operations-card-heading"><h3>{row.isRecovery ? 'Resource recovery' : 'Allocation pending'}</h3><Badge status={row.booking.bookingStatus} /></div>
            <dl className="operations-summary-fields"><div><dt>Departure</dt><dd>{date(row.booking.startDatetime)}</dd></div><div><dt>Return</dt><dd>{date(row.booking.endDatetime)}</dd></div><div><dt>Allocation attempts</dt><dd>{row.attempts}</dd></div></dl>
            <p>{assignmentMessage({ status: "PENDING", reason: row.lastFailure })}</p>
            <details><summary>Booking reference</summary><p className="operations-reference">{row.bookingId}</p></details>
            <div className="operations-action-buttons"><Button href={`/staff/bookings/${row.bookingId}`} variant="outline">Open booking</Button><Button id={`recovery-${row.bookingId}`} variant="outline" disabled={action !== null || Boolean(uncertain) || busy} onClick={() => open({ operation: "retry", id: row.bookingId })}>Review recovery</Button></div>
          </Card>) : <EmptyState title="No pending allocation requests" description="Paid bookings needing allocation or recovery will appear here. This queue does not list all dispatched bookings." />}
        {page.nextCursor && <div className="flex flex-wrap gap-3"><Button variant="outline" disabled={action !== null} onClick={() => setCursor(page.nextCursor)}>Next page</Button>{cursor && <Button variant="quiet" disabled={action !== null} onClick={refresh}>Back to first page</Button>}</div>}
        {!page.nextCursor && cursor && <Button variant="quiet" disabled={action !== null} onClick={refresh}>Back to first page</Button>}
      </section></Panel>}
  </div>;
}
function PaymentRow({ row, disabled, open }: { row: PendingPayment; disabled: boolean; open: (action: Action) => void }) {
  return <Card className="operations-queue-card">
    <div className="operations-card-heading"><h3>{row.providerReference}</h3><Badge status={row.paymentStatus} /></div>
    <dl className="operations-summary-fields"><div><dt>Receipt amount</dt><dd className="operations-money">{money(row.amount)}</dd></div><div><dt>Payment method</dt><dd className="capitalize">{label(row.paymentMethod)}</dd></div><div><dt>Recorded</dt><dd>{date(row.createdAt)}</dd></div></dl>
    <details><summary>Evidence & references</summary><p className="operations-reference">Booking: {row.bookingId}</p><p className="operations-reference">Payment: {row.id}</p>{row.audits.map((audit, index) => <p key={index} className="operations-evidence">{label(audit.action)} · {date(audit.occurredAt)}<br />{audit.reason}</p>)}</details>
    <div className="operations-action-buttons"><Button id={`approve-${row.id}`} disabled={disabled} onClick={() => open({ operation: "approve", id: row.id })}>Review approval</Button><Button id={`reject-${row.id}`} variant="outline" disabled={disabled} onClick={() => open({ operation: "reject", id: row.id })}>Review rejection</Button><Button href={`/staff/bookings/${row.bookingId}`} variant="quiet">Open booking</Button></div>
  </Card>;
}
