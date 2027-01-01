"use client";
import { RecordPhotoEditor } from "./RecordPhoto";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { Badge, Modal, PageHeading } from "@/components/staff/StaffUI";
import AdminPersonPicker from "./AdminPersonPicker";
import { useEffect, useId, useRef, useState, type FormEvent, type SelectHTMLAttributes } from "react";
import { Alert, Button, Card, EmptyState, FormField, Input, Textarea } from "@/components/ui";
import { adminResources, isRecord, recordStatus, recordTitle, stopFields, text, type AdminAction, type AdminField, type AdminResource } from "@/lib/admin/config";
import { buildAdminFields, manilaDateTime } from "@/lib/admin/forms";
import Link from "next/link";
import { parseAdminVehicleTypes, type AdminVehicleType } from "@/lib/admin/vehicle-types";

type Row = Record<string, unknown> & { id: string };
type Editor = { action: AdminAction; row?: Row };
type Values = Record<string, string>;
type CatalogType = AdminVehicleType;
const selectClass = "min-h-12 w-full rounded-xl border border-border bg-background px-4 py-3 text-base text-foreground focus:outline-2 focus:outline-primary sm:text-sm";
function submitLabel(resource: AdminResource, action: AdminAction) {
  if (action.id === "create") return { staff: "Create staff profile", vehicles: "Create vehicle", drivers: "Create driver", packages: "Create package" }[resource as "staff" | "vehicles" | "drivers" | "packages"] || action.label;
  if (action.id === "edit") return { staff: "Save profile", vehicles: "Save vehicle", drivers: "Update licence", packages: "Save package" }[resource as "staff" | "vehicles" | "drivers" | "packages"] || action.label;
  if (action.id === "pair") return "Save driver pairing";
  if (action.id === "employment") return "Update employment status";
  if (action.id === "status") return "Update readiness";
  return action.label;
}
const blankStop = (): Values => ({ locationName: "", formattedAddress: "", activity: "", latitude: "", longitude: "", defaultStopMinutes: "0" });

function CategorySelect({ invalid, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return <select {...props} aria-invalid={invalid || undefined} />;
}

function readRows(body: unknown): { rows: Row[]; total: number; pages: number } {
  const rows = Array.isArray(body) ? body : isRecord(body) && Array.isArray(body.data) ? body.data : null;
  if (!rows || !rows.every(row => isRecord(row) && typeof row.id === "string")) throw new Error("The service returned an invalid record list.");
  const meta = isRecord(body) && isRecord(body.meta) ? body.meta : null;
  return { rows: rows as Row[], total: meta && typeof meta.total === "number" ? meta.total : rows.length, pages: meta && typeof meta.totalPages === "number" ? Math.max(1, meta.totalPages) : 1 };
}
function initialValues(editor: Editor): Values {
  const row: Record<string, unknown> = editor.row ?? {};
  const values = isRecord(row.user) ? { ...row, ...row.user } : row;
  return Object.fromEntries(editor.action.fields.map(field => {
    let value = text(values[field.name]);
    if (field.name === "driverId") value = text(row.assignedDriverId);
    if (field.kind === "date") value = value.slice(0, 10);
    if (field.kind === "datetime-local" && value) {
      const date = new Date(value);
      if (Number.isFinite(date.getTime())) value = manilaDateTime(date);
    }
    return [field.name, value];
  }));
}
function Field({ field, value, onChange, id, catalog }: { field: AdminField; value: string; onChange: (value: string) => void; id: string; catalog?: readonly CatalogType[] }) {
  if (field.name === "vehicleTypeId" && catalog) return <FormField htmlFor={id} label="Vehicle Category" hint="Inactive categories remain available for existing fleet records."><CategorySelect id={id} name={id} required value={value} onChange={event => onChange(event.target.value)} className={selectClass}><option value="">Choose a Vehicle Category</option>{catalog.map(type => <option key={type.id} value={type.id}>{type.name}{type.isActive ? "" : " (Inactive)"}</option>)}</CategorySelect></FormField>;
  if (field.kind === "select") return <div><label className="text-sm font-semibold" htmlFor={id}>{field.label}</label><select id={id} name={id} required value={value} onChange={event => onChange(event.target.value)} className={"mt-2 " + selectClass}><option value="">Choose {field.label.toLowerCase()}</option>{field.options?.map(option => <option key={option} value={option}>{option.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase())}</option>)}</select></div>;
  return <FormField htmlFor={id} label={field.label} optional={field.optional} hint={field.hint}>
    {field.kind === "textarea" ? <Textarea name={id} value={value} onChange={event => onChange(event.target.value)} required={!field.optional} maxLength={field.maxLength} rows={3} /> :
      <Input name={id} type={field.kind ?? "text"} value={value} onChange={event => onChange(event.target.value)} required={!field.optional} min={field.min} max={field.max} step={field.step} maxLength={field.maxLength} />}
  </FormField>;
}
function RecordDetails({ resource, row }: { resource: AdminResource; row: Row }) {
  const user = isRecord(row.user) ? row.user : {};
  const type = isRecord(row.vehicleType) ? row.vehicleType : {};
  const entries: Array<[string, string]> = [["Record ID", row.id]];
  if (resource === "staff") entries.push(["Auth user ID", text(row.userId)], ["Phone", text(user.phoneNumber)], ["Account", text(user.accountStatus)], ["Driver ID", isRecord(row.driver) ? text(row.driver.id) : "Not linked"]);
  if (resource === "vehicles") entries.push(["Plate", text(row.plateNumber)], ["Passenger capacity", text(row.passengerCapacity)], ["Category", text(type.vehicleType)], ["Model year", text(row.yearModel)], ["Color", text(row.color)], ["Fuel", text(row.fuelType)], ["Fuel efficiency (km/L)", text(row.fuelEfficiency)], ["Designated Driver", isRecord(row.assignedDriver) ? recordTitle("drivers", row.assignedDriver) : "Not paired"], ["Vehicle type ID", text(row.vehicleTypeId)], ["Designated Driver ID", text(row.assignedDriverId) || "Not paired"]);
  if (resource === "drivers") entries.push(["Staff ID", text(row.staffId)], ["Licence", text(row.licenseNumber)], ["Licence expiry", text(row.licenseExpiry).slice(0, 10)], ["Designated vehicle", isRecord(row.vehicle) ? text(row.vehicle.vehicleModel) + " · " + text(row.vehicle.plateNumber) : "Not paired"]);
  if (resource === "packages") entries.push(["Base price (PHP)", text(row.basePrice)], ["Duration (minutes)", text(row.estimatedDurationMinutes)], ["Route stops", Array.isArray(row.stops) ? String(row.stops.length) : "0"]);
  if (resource === "vehicle-types") entries.push(["Customer catalog", row.isActive ? "Active, subject to pricing and fleet availability" : "Hidden from new bookings"]);
  if (resource === "pricing") entries.push(["Vehicle type", text(type.vehicleType)], ["Vehicle type ID", text(row.vehicleTypeId)], ["Base rate (PHP)", text(row.baseRate)], ["Minimum adjustment (%)", text(row.minAdjustmentPct)], ["Maximum adjustment (%)", text(row.maxAdjustmentPct)], ["Effective from", text(row.effectiveFrom)], ["Effective until", text(row.effectiveUntil) || "No end date"]);
  return <details className="admin-record-details"><summary>Record details & references</summary><dl className="admin-detail-grid">{entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}</dl></details>;
}

function RecordSummary({ resource, row }: { resource: AdminResource; row: Row }) {
  const user = isRecord(row.user) ? row.user : {};
  const vehicle = isRecord(row.vehicle) ? row.vehicle : {};
  const type = isRecord(row.vehicleType) ? row.vehicleType : {};
  const money = (value: unknown) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(value));
  const fields: [string, string][] = resource === "vehicle-types"
    ? [["Customer catalog", row.isActive ? "Active" : "Hidden"], ["Booking readiness", "Requires current pricing and an available vehicle with a Driver"]]
    : resource === "staff"
    ? [["Phone", text(user.phoneNumber) || "Not provided"], ["Driver profile", isRecord(row.driver) ? "Linked" : "Not linked"]]
    : resource === "vehicles"
      ? [["Plate number", text(row.plateNumber)], ["Passengers", text(row.passengerCapacity)], ["Category", text(type.vehicleType) || "Not recorded"], ["Designated Driver", isRecord(row.assignedDriver) ? recordTitle("drivers", row.assignedDriver) : "Not paired"]]
      : resource === "drivers"
        ? [["Licence", text(row.licenseNumber)], ["Expires", text(row.licenseExpiry).slice(0, 10)], ["Vehicle", text(vehicle.plateNumber) || "Not paired"]]
        : [["Base price", money(row.basePrice)], ["Duration", `${Math.floor(Number(row.estimatedDurationMinutes) / 60)}h${Number(row.estimatedDurationMinutes) % 60 ? ` ${Number(row.estimatedDurationMinutes) % 60}m` : ""}`], ["Route stops", Array.isArray(row.stops) ? String(row.stops.length) : "0"]];
  return <dl className="admin-record-summary">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}</dl>;
}
export function AdminEditor({ editor, resource, catalog, catalogBlocked, onClose, onSaved }: { editor: Editor; resource: AdminResource; catalog: readonly CatalogType[]; catalogBlocked: boolean; onClose: () => void; onSaved: () => void }) {
  const formId = useId();
  const [values, setValues] = useState<Values>(() => initialValues(editor));
  const [stops, setStops] = useState<Values[]>(() => Array.isArray(editor.row?.stops) ? editor.row.stops.filter(isRecord).map(stop => Object.fromEntries(stopFields.map(field => [field.name, text(stop[field.name])]))) : [blankStop(), blankStop()]);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const categoryBlocked = resource === "vehicles" && editor.action.fields.some(field => field.name === "vehicleTypeId") && catalogBlocked;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || photoBusy || uncertain || categoryBlocked) return;
    const form = new FormData(event.currentTarget);
    const submittedValues = (fields: readonly AdminField[], prefix: string): Values => Object.fromEntries(fields.map(field => [field.name, String(form.get(prefix + field.name) ?? "")]));
    inFlight.current = true; setBusy(true); setError(null);
    try {
      const submitted = submittedValues(editor.action.fields, "admin-");
      const body = buildAdminFields(editor.action.fields, submitted);
      if (editor.action.id === "pair") body.driverId = submitted.driverId?.trim() || null;
      if (editor.action.stops) body.stops = stops.map((_, index) => ({ ...buildAdminFields(stopFields, submittedValues(stopFields, "stop-" + index + "-")), stopType: index === 0 ? "PICKUP" : index === stops.length - 1 ? "DROPOFF" : "INTERMEDIATE" }));
      const response = await fetch("/api/admin/" + resource, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: editor.action.id, id: editor.row?.id, values: body, confirmed }), signal: AbortSignal.timeout(30000) });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status >= 500) setUncertain(true);
        throw new Error(isRecord(result) && typeof result.message === "string" ? result.message : "The change could not be saved.");
      }
      if (!isRecord(result)) {
        setUncertain(true);
        throw new Error("The saved result could not be verified. Refresh the records before retrying.");
      }
      onSaved();
    } catch (failure) {
      if (!(failure instanceof Error) || failure.name === "TypeError" || failure.name === "TimeoutError") setUncertain(true);
      setError(failure instanceof Error ? failure.message : "The service could not be reached.");
    } finally { inFlight.current = false; setBusy(false); }
  }
  return <Modal title={editor.action.label} placement={editor.action.fields.length > 1 || editor.action.stops ? "side" : "center"} wide={Boolean(editor.action.stops)} busy={busy || photoBusy} onClose={onClose} footer={<><Button className="staff-button" type="submit" form={formId} disabled={busy || photoBusy || uncertain || categoryBlocked}>{busy ? "Saving..." : submitLabel(resource, editor.action)}</Button><Button className="staff-button" type="button" variant="outline" disabled={busy || photoBusy} onClick={onClose}>{uncertain ? "Close and refresh records" : "Cancel"}</Button></>}><form id={formId} onSubmit={submit} className="admin-editor-form">
    {editor.row && <p className="admin-editor-context">{recordTitle(resource, editor.row)}<span>Reference {editor.row.id.slice(0, 8).toUpperCase()}</span></p>}
    {editor.row && editor.action.id === "edit" && (resource === "staff" || resource === "vehicles" || resource === "drivers") && <RecordPhotoEditor resource={resource} id={editor.row.id} name={recordTitle(resource, editor.row)} disabled={busy || uncertain} onBusyChange={setPhotoBusy} />}
    {categoryBlocked && <Alert variant="warning">Vehicle categories are unavailable. Close this dialog and refresh records before saving a vehicle.</Alert>}
    <fieldset disabled={busy || photoBusy || uncertain || categoryBlocked} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">{editor.action.fields.map(field => ["staffId", "driverId"].includes(field.name) ? <AdminPersonPicker key={field.name} kind={field.name === "staffId" ? "staff" : "driver"} id={"admin-" + field.name} value={values[field.name] ?? ""} initialLabel={isRecord(editor.row?.assignedDriver) ? recordTitle("drivers", editor.row.assignedDriver) : undefined} onChange={value => setValues(current => ({ ...current, [field.name]: value }))} /> : <Field key={field.name} id={"admin-" + field.name} field={field} catalog={catalog} value={values[field.name] ?? ""} onChange={value => setValues(current => ({ ...current, [field.name]: value }))} />)}</div>
      {editor.action.stops && <section aria-label="Package route" className="space-y-4"><h3 className="font-bold">Ordered route</h3><p className="text-sm text-muted-foreground">The first stop is pickup and the last is drop-off. Stops between them are intermediate stops.</p>{stops.map((stop, index) => <fieldset key={index} className="rounded-xl border border-border p-4"><legend className="px-2 font-semibold">Stop {index + 1} ({index === 0 ? "Pickup" : index === stops.length - 1 ? "Drop-off" : "Intermediate"})</legend><div className="grid gap-4 sm:grid-cols-2">{stopFields.map(field => <Field key={field.name} id={"stop-" + index + "-" + field.name} field={field} value={stop[field.name] ?? ""} onChange={value => setStops(current => current.map((item, position) => position === index ? { ...item, [field.name]: value } : item))} />)}</div>{stops.length > 2 && <Button className="mt-4" type="button" variant="quiet" onClick={() => setStops(current => current.filter((_, position) => position !== index))}>Remove stop {index + 1}</Button>}</fieldset>)}<Button className="staff-button" type="button" variant="outline" disabled={stops.length >= 30} onClick={() => setStops(current => [...current.slice(0, -1), blankStop(), current[current.length - 1]])}>Add intermediate stop</Button></section>}
      {editor.action.confirmation && <label className="flex items-start gap-3 rounded-xl border border-border bg-surface-warm p-4 text-sm leading-6"><input type="checkbox" required checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-1 h-5 w-5 accent-primary" /><span>{editor.action.confirmation}</span></label>}
    </fieldset>
    {error && <Alert variant="danger">{error}</Alert>}
    {uncertain && <Alert variant="warning">The result could not be confirmed. Refresh the records and check whether the change was saved before trying again.</Alert>}

  </form></Modal>;
}
export default function AdminWorkspace({ resource }: { resource: AdminResource }) {
  const definition = adminResources[resource];
  const [rows, setRows] = useState<Row[]>([]);
  const [catalog, setCatalog] = useState<CatalogType[]>([]);
  const [catalogError, setCatalogError] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState("");
  const editorTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!editor && !loading && (resource !== "vehicles" || !catalogLoading) && editorTrigger.current) {
      const trigger = editorTrigger.current;
      (trigger.isConnected ? trigger : document.getElementById(trigger.id))?.focus();
      editorTrigger.current = null;
    }
  }, [editor, loading, resource, catalogLoading]);
  function reload() { setLoading(true); setCatalogLoading(true); setRefresh(value => value + 1); }
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      let adjustedPage = false;
      try {
        const response = await fetch("/api/admin/" + resource + "?page=" + page, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) });
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(isRecord(body) && typeof body.message === "string" ? body.message : "Unable to load records.");
        const result = readRows(body);
        if (!controller.signal.aborted) {
          if (page > result.pages) { adjustedPage = true; setLoading(true); setPage(result.pages); return; }
          setRows(result.rows); setPages(result.pages); setTotal(result.total); setError(null);
        }
      } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Unable to load records."); }
      finally { if (!controller.signal.aborted && !adjustedPage) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [resource, page, refresh]);
  useEffect(() => {
    if (resource !== "vehicles") return;
    const controller = new AbortController();
    fetch("/api/admin/vehicle-types", { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) }).then(async response => {
      const body: unknown = await response.json();
      const categories = parseAdminVehicleTypes(body);
      if (!response.ok || !categories) throw new Error("Catalog unavailable");
      if (!controller.signal.aborted) { setCatalog(categories); setCatalogError(false); }
    }).catch(() => { if (!controller.signal.aborted) { setCatalog([]); setCatalogError(true); } }).finally(() => { if (!controller.signal.aborted) setCatalogLoading(false); });
    return () => controller.abort();
  }, [resource, refresh]);
  const visible = rows.filter(row => (recordTitle(resource, row) + " " + row.id + " " + text(row.plateNumber) + " " + recordStatus(row)).toLowerCase().includes(search.toLowerCase()));
  return <><PageHeading title={definition.title} description={definition.description} action={<Button className="staff-button" disabled={loading || Boolean(error) || Boolean(editor) || (resource === "vehicles" && (catalogLoading || catalogError || !catalog.length))} onClick={event => { editorTrigger.current = event.currentTarget; setNotice(null); setEditor({ action: definition.actions[0] }); }}>{definition.actions[0].label}</Button>} />
    {notice && <Alert variant="success">{notice}</Alert>}
    {resource === "vehicle-types" && <div className="admin-catalog"><strong>Category setup</strong><p>New categories start hidden. Prepare approved pricing, vehicle records and Driver pairings before activating a category.</p><div className="flex flex-wrap gap-4"><Link href="/admin/pricing" className="font-semibold text-primary underline underline-offset-4">Manage Pricing</Link><Link href="/admin/vehicles" className="font-semibold text-primary underline underline-offset-4">Manage Vehicles</Link></div></div>}
    {editor && <AdminEditor key={editor.action.id + (editor.row?.id ?? "new")} editor={editor} resource={resource} catalog={catalog} catalogBlocked={catalogLoading || catalogError || !catalog.length} onClose={() => { setEditor(null); reload(); }} onSaved={() => { setEditor(null); setNotice("Change saved. Records are being refreshed."); reload(); }} />}
    {resource === "vehicles" && <div className="admin-catalog"><strong>Vehicle categories</strong><Link href="/admin/vehicle-types" className="font-semibold text-primary underline underline-offset-4">Manage Categories</Link>{catalogLoading ? <p role="status">Loading vehicle categories...</p> : catalogError ? <p role="alert">The vehicle catalog is unavailable. Use Refresh records to retry.</p> : catalog.length ? <div className="admin-category-list">{catalog.map(type => <span key={type.id}>{type.name}{type.isActive ? "" : " (Inactive)"}</span>)}</div> : <p>No vehicle categories exist. A category must be set up before adding a vehicle.</p>}</div>}
    <div className="admin-toolbar"><div><label htmlFor="admin-search">Search this page</label><Input id="admin-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, reference or status" /></div><p className="admin-result-count" role="status">{!loading && !error ? `${visible.length} shown${definition.paginated ? ` of ${total} records` : ""}` : ""}</p><Button className="staff-button" variant="outline" disabled={loading || Boolean(editor)} onClick={reload}>Refresh records</Button></div>
    {loading ? <WorkspaceSkeleton variant="cards" label="Loading administration records" /> : error ? <Alert variant="danger">{error} <Button className="staff-button" variant="quiet" onClick={reload}>Try again</Button></Alert> : !visible.length ? <EmptyState title={search ? "No matching records" : "No records yet"} description={search ? "Change the filter to see more records on this page." : "Create a record to get started."} /> : <div className="admin-record-list">{visible.map(row => <Card className="admin-card admin-record" key={row.id}><div className="admin-record-header"><div className="admin-record-identity"><h2>{recordTitle(resource, row)}</h2><Badge status={recordStatus(row)} /></div><div className="admin-record-action">{definition.actions.some(action => action.id === "edit") && <Button id={"edit-" + row.id} variant="outline" className="staff-button" disabled={Boolean(editor)} onClick={event => { const action = definition.actions.find(item => item.id === "edit"); if (action) { editorTrigger.current = event.currentTarget; setNotice(null); setEditor({ action, row }); } }}>{resource === "drivers" ? "Edit licence" : resource === "packages" ? "Edit package" : resource === "vehicles" ? "Edit vehicle" : "Edit profile"}</Button>}<div><label htmlFor={"actions-" + row.id} className="sr-only">More actions for {recordTitle(resource, row)}</label><select id={"actions-" + row.id} disabled={Boolean(editor)} value="" onChange={event => { const action = definition.actions.find(item => item.id === event.target.value); if (action) { editorTrigger.current = event.currentTarget; setNotice(null); setEditor({ action, row }); } }}><option value="">More actions</option>{definition.actions.filter(action => action.record && action.id !== "edit").map(action => <option key={action.id} value={action.id}>{action.label}</option>)}</select></div></div></div><RecordSummary resource={resource} row={row} /><RecordDetails resource={resource} row={row} /></Card>)}</div>}
    {definition.paginated && <div className="admin-pagination"><p>Page {page} of {pages}<span>{total} total records</span></p><div><Button className="staff-button" variant="outline" disabled={loading || Boolean(editor) || page <= 1} onClick={() => { setLoading(true); setPage(value => value - 1); }}>Previous</Button><Button className="staff-button" variant="outline" disabled={loading || Boolean(editor) || page >= pages} onClick={() => { setLoading(true); setPage(value => value + 1); }}>Next</Button></div></div>}
  </>;
}
