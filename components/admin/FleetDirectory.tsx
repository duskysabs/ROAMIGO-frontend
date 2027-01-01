"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Alert, Button, EmptyState, Input } from "@/components/ui";
import { Badge, Modal, PageHeading, Panel } from "@/components/staff/StaffUI";
import StaffIcon from "@/components/staff/StaffIcon";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { RecordIdentity, RecordPhoto } from "./RecordPhoto";
import { AdminEditor } from "./AdminWorkspace";
import { adminResources, isRecord, type AdminAction } from "@/lib/admin/config";
import { parseAdminVehicleTypes, type AdminVehicleType } from "@/lib/admin/vehicle-types";
import { driverName, driverStatuses, fleetDate, fleetLabel, parseFleetPage, parseFleetRecord, vehicleStatuses, type DriverRecord, type FleetPage, type FleetRecord, type FleetResource, type VehicleRecord } from "@/lib/admin/fleet";

type Filters = { search: string; status: string; vehicleTypeId: string };
type Editor = { action: AdminAction; row?: FleetRecord; returnId?: string };
const initialFilters: Filters = { search: "", status: "", vehicleTypeId: "" };
function title(resource: FleetResource, row: FleetRecord): string { return resource === "vehicles" ? (row as VehicleRecord).vehicleModel : driverName(row as DriverRecord); }
function errorMessage(body: unknown): string { return isRecord(body) && typeof body.message === "string" ? body.message : "Records could not be loaded. Try again."; }
function Fields({ entries }: { entries: Array<[string, ReactNode]> }) {
  return <dl className="operations-record-fields">{entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
function Details({ resource, id, onClose, onEdit }: { resource: FleetResource; id: string; onClose: () => void; onEdit: (action: AdminAction, row: FleetRecord) => void }) {
  const [record, setRecord] = useState<FleetRecord | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/" + resource + "?id=" + encodeURIComponent(id), { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) }).then(async response => {
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(errorMessage(body));
      const parsed = parseFleetRecord(resource, body);
      if (!parsed || parsed.id !== id) throw new Error("The record could not be verified. Try again.");
      if (!controller.signal.aborted) setRecord(parsed);
    }).catch(failure => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Unable to load details."); });
    return () => controller.abort();
  }, [resource, id, revision]);
  const vehicle = resource === "vehicles" ? record as VehicleRecord | null : null;
  const driver = resource === "drivers" ? record as DriverRecord | null : null;
  return <Modal title={record ? title(resource, record) : resource === "vehicles" ? "Vehicle Details" : "Driver Details"} placement="side" onClose={onClose}>
    {error ? <Alert variant="danger"><p>{error}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => { setError(""); setRecord(null); setRevision(value => value + 1); }}>Retry</Button></Alert> : !record ? <WorkspaceSkeleton variant="detail" label="Loading record details" /> : <div className="admin-directory-details">
      <RecordIdentity resource={resource} id={record.id} name={title(resource, record)} description={vehicle ? `${vehicle.plateNumber} · ${fleetLabel(vehicle.vehicleType.vehicleType)}` : "Driver"}><Badge status={fleetLabel(vehicle ? vehicle.vehicleStatus : driver!.driverStatus)} /></RecordIdentity>
      {vehicle && <><Panel title="Vehicle Profile"><Fields entries={[
        ["Model", vehicle.vehicleModel], ["Plate Number", vehicle.plateNumber], ["Category", fleetLabel(vehicle.vehicleType.vehicleType)], ["Readiness", <Badge key="status" status={fleetLabel(vehicle.vehicleStatus)} />],
        ["Passenger Capacity", vehicle.passengerCapacity], ["Year Model", vehicle.yearModel], ["Color", vehicle.color], ["Fuel Type", fleetLabel(vehicle.fuelType)], ["Fuel Efficiency", `${vehicle.fuelEfficiency} km/L`],
      ]} /></Panel><Panel title="Designated Driver">{vehicle.assignedDriver ? <><div className="record-photo-related"><RecordPhoto resource="staff" id={vehicle.assignedDriver.staffId} name={driverName(vehicle.assignedDriver)} compact /><strong>{driverName(vehicle.assignedDriver)}</strong></div><Fields entries={[["Name", driverName(vehicle.assignedDriver)], ["Phone", vehicle.assignedDriver.staff.user.phoneNumber || "Not provided"], ["Licence Number", vehicle.assignedDriver.licenseNumber], ["Readiness", <Badge key="driver-status" status={fleetLabel(vehicle.assignedDriver.driverStatus)} />]]} /></> : <p className="staff-form-pad">No driver is paired with this vehicle.</p>}</Panel></>}
      {driver && <><Panel title="Driver Profile"><Fields entries={[
        ["Full Name", driverName(driver)], ["Phone", driver.staff.user.phoneNumber || "Not provided"], ["Licence Number", driver.licenseNumber], ["Licence Expiry", fleetDate(driver.licenseExpiry)],
        ["Readiness", <Badge key="status" status={fleetLabel(driver.driverStatus)} />], ["Employment Status", <Badge key="employment" status={fleetLabel(driver.staff.employmentStatus)} />], ["Account Status", <Badge key="account" status={fleetLabel(driver.staff.user.accountStatus)} />],
      ]} /></Panel><Panel title="Paired Vehicle">{driver.vehicle ? <><div className="record-photo-related"><RecordPhoto resource="vehicles" id={driver.vehicle.id} name={driver.vehicle.vehicleModel} compact /><div><strong>{driver.vehicle.vehicleModel}</strong><p>{driver.vehicle.plateNumber}</p></div></div><Fields entries={[["Model", driver.vehicle.vehicleModel], ["Plate Number", driver.vehicle.plateNumber], ["Category", fleetLabel(driver.vehicle.vehicleType.vehicleType)], ["Readiness", <Badge key="vehicle-status" status={fleetLabel(driver.vehicle.vehicleStatus)} />]]} /></> : <p className="staff-form-pad">This driver has no paired vehicle.</p>}</Panel></>}
      <div className="admin-directory-detail-actions">{adminResources[resource].actions.filter(action => action.record).map(action => <Button key={action.id} variant={action.id === "edit" ? "primary" : "outline"} onClick={() => onEdit(action, record)}>{action.label}</Button>)}</div>
      <details className="admin-directory-references"><summary>Technical References</summary><Fields entries={[["Record ID", record.id], ...(vehicle ? [["Vehicle Category ID", vehicle.vehicleTypeId], ["Designated Driver ID", vehicle.assignedDriverId || "Not paired"]] as Array<[string, ReactNode]> : [["Staff ID", driver!.staffId]] as Array<[string, ReactNode]>)]} /></details>
    </div>}
  </Modal>;
}
export default function FleetDirectory({ resource }: { resource: FleetResource }) {
  const vehicles = resource === "vehicles";
  const definition = adminResources[resource];
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<FleetPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [catalog, setCatalog] = useState<AdminVehicleType[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(vehicles);
  const [catalogError, setCatalogError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const filtered = Object.values(filters).some(Boolean);
  const catalogBlocked = catalogLoading || catalogError || catalog.length === 0;
  useEffect(() => {
    if (!vehicles) return;
    const controller = new AbortController();
    fetch("/api/admin/vehicle-types", { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) }).then(async response => {
      const body: unknown = await response.json();
      const parsed = parseAdminVehicleTypes(body);
      if (!response.ok || !parsed) throw new Error("Vehicle categories are unavailable.");
      if (!controller.signal.aborted) { setCatalog(parsed); setCatalogError(false); }
    }).catch(() => { if (!controller.signal.aborted) { setCatalog([]); setCatalogError(true); } }).finally(() => { if (!controller.signal.aborted) setCatalogLoading(false); });
    return () => controller.abort();
  }, [vehicles, revision]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let correctingPage = false;
      try {
        const query = new URLSearchParams({ page: String(page) });
        for (const [key, value] of Object.entries(filters)) if (value.trim()) query.set(key, value.trim());
        const response = await fetch("/api/admin/" + resource + "?" + query, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) });
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(errorMessage(body));
        const parsed = parseFleetPage(resource, body);
        if (!parsed || parsed.page !== page) throw new Error("The records could not be verified. Try again.");
        if (!controller.signal.aborted) {
          if (page > parsed.pages) { correctingPage = true; setPage(parsed.pages); return; }
          setData(parsed); setError("");
        }
      } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Unable to load records."); }
      finally { if (!controller.signal.aborted && !correctingPage) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [resource, filters, page, revision]);
  function reload() { if (vehicles) setCatalogLoading(true); setLoading(true); setError(""); setData(null); setRevision(value => value + 1); }
  function changeFilter(key: keyof Filters, value: string) { setFilters(current => ({ ...current, [key]: value })); setPage(1); setLoading(true); setError(""); setData(null); }
  function closeEditor(saved: boolean) {
    const returnId = saved && editor?.action.id === "delete" ? undefined : editor?.returnId;
    setEditor(null); if (returnId) setSelectedId(returnId);
    if (saved) setNotice("Changes saved.");
    reload();
  }
  const headers = vehicles ? ["Vehicle", "Plate Number", "Category", "Passengers", "Designated Driver", "Readiness", "Details"] : ["Driver", "Licence Number", "Licence Expiry", "Paired Vehicle", "Readiness", "Details"];
  return <div className={`admin-directory fleet-directory ${vehicles ? "fleet-directory-vehicles" : "fleet-directory-drivers"}`}>
    <PageHeading title={definition.title} description={vehicles ? "Manage vehicle details, readiness, and designated drivers." : "Manage driver licences, readiness, and vehicle pairings."} action={<div className="admin-directory-heading-actions">{vehicles && <Button href="/admin/vehicle-types" variant="quiet">Vehicle Categories<StaffIcon name="arrow" /></Button>}<Button disabled={loading || (vehicles && catalogBlocked)} onClick={() => { setNotice(""); setEditor({ action: definition.actions[0] }); }}>{definition.actions[0].label}</Button></div>} />
    {notice && <Alert variant="success">{notice}</Alert>}
    {vehicles && catalogError && <Alert variant="warning">Vehicle categories could not be loaded. Creating or editing a vehicle requires a verified category list. <Button variant="quiet" onClick={reload}>Retry</Button></Alert>}
    {vehicles && !catalogLoading && !catalogError && catalog.length === 0 && <Alert variant="warning">Create a vehicle category before adding vehicles.</Alert>}
    <div className="admin-directory-filters fleet-directory-filters">
      <div className="admin-directory-search"><label htmlFor="fleet-search">Search {definition.title}</label><Input id="fleet-search" type="search" maxLength={100} value={filters.search} placeholder={vehicles ? "Model, plate, color or driver licence" : "First name, last name or licence number"} onChange={event => changeFilter("search", event.target.value)} /></div>
      <div><label htmlFor="fleet-status">Readiness</label><select id="fleet-status" value={filters.status} onChange={event => changeFilter("status", event.target.value)}><option value="">All Statuses</option>{(vehicles ? vehicleStatuses : driverStatuses).map(status => <option key={status} value={status}>{fleetLabel(status)}</option>)}</select></div>
      {vehicles && <div><label htmlFor="fleet-category">Vehicle Category</label><select id="fleet-category" value={filters.vehicleTypeId} disabled={catalogLoading || catalogError} onChange={event => changeFilter("vehicleTypeId", event.target.value)}><option value="">{catalogLoading ? "Loading Categories..." : catalogError ? "Categories Unavailable" : "All Categories"}</option>{catalog.map(category => <option key={category.id} value={category.id}>{fleetLabel(category.name)}{category.isActive ? "" : " (Inactive)"}</option>)}</select></div>}
      {filtered && <Button variant="quiet" onClick={() => { setFilters(initialFilters); setPage(1); reload(); }}>Clear Filters</Button>}
    </div>
    {loading ? <WorkspaceSkeleton variant="table" label={`Loading ${resource}`} /> : error ? <Alert variant="danger"><p>{error}</p><Button className="mt-3" variant="outline" onClick={reload}>Retry</Button></Alert> : data && <Panel title={`${data.total.toLocaleString("en-PH")} ${vehicles ? data.total === 1 ? "Vehicle" : "Vehicles" : data.total === 1 ? "Driver" : "Drivers"}`}>
      {data.rows.length ? <div className="staff-table-wrap staff-responsive-table"><table className="staff-table admin-directory-table"><caption className="sr-only">{definition.title}, {data.total} matching records</caption><thead><tr>{headers.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{data.rows.map(row => {
        const vehicle = vehicles ? row as VehicleRecord : null;
        const driver = !vehicles ? row as DriverRecord : null;
        return <tr key={row.id}>
          <th scope="row" data-label={vehicles ? "Vehicle" : "Driver"}><strong>{title(resource, row)}</strong><small>{vehicle ? `${vehicle.yearModel} · ${vehicle.color}` : driver!.staff.user.phoneNumber || "Phone not provided"}</small></th>
          {vehicle ? <><td data-label="Plate Number">{vehicle.plateNumber}</td><td data-label="Category">{fleetLabel(vehicle.vehicleType.vehicleType)}</td><td data-label="Passengers">{vehicle.passengerCapacity}</td><td data-label="Designated Driver" className={vehicle.assignedDriver ? undefined : "admin-directory-missing"}>{vehicle.assignedDriver ? driverName(vehicle.assignedDriver) : "Not paired"}</td><td data-label="Readiness"><Badge status={fleetLabel(vehicle.vehicleStatus)} /></td></> : <><td data-label="Licence Number">{driver!.licenseNumber}</td><td data-label="Licence Expiry">{fleetDate(driver!.licenseExpiry)}</td><td data-label="Paired Vehicle" className={driver!.vehicle ? undefined : "admin-directory-missing"}>{driver!.vehicle?.plateNumber || "Not paired"}</td><td data-label="Readiness"><Badge status={fleetLabel(driver!.driverStatus)} /></td></>}
          <td data-label="Details"><Button variant="quiet" size="sm" className="admin-directory-view" aria-label={`View Details for ${title(resource, row)}${vehicle ? " " + vehicle.plateNumber : ""}`} onClick={() => setSelectedId(row.id)}>View Details<StaffIcon name="arrow" /></Button></td>
        </tr>;
      })}</tbody></table></div> : <EmptyState title={filtered ? "No Matching Records" : `No ${definition.title} Yet`} description={filtered ? "Change or clear your filters to see more records." : "Create a record to get started."} />}
      <div className="staff-pagination"><span>{data.total === 0 ? "No matching records" : `Showing ${(data.page - 1) * 20 + 1} to ${Math.min(data.page * 20, data.total)} of ${data.total}`}</span><div><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => { setPage(value => value - 1); setLoading(true); setData(null); }}>Previous</Button><span>Page {data.page} of {data.pages}</span><Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => { setPage(value => value + 1); setLoading(true); setData(null); }}>Next</Button></div></div>
    </Panel>}
    {selectedId && <Details key={selectedId} resource={resource} id={selectedId} onClose={() => setSelectedId(null)} onEdit={(action, row) => { setEditor({ action, row, returnId: row.id }); setSelectedId(null); setNotice(""); }} />}
    {editor && <AdminEditor key={editor.action.id + (editor.row?.id ?? "new")} editor={editor} resource={resource} catalog={catalog} catalogBlocked={catalogBlocked} onClose={() => closeEditor(false)} onSaved={() => closeEditor(true)} />}
  </div>;
}
