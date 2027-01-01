"use client";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Button, Input, Textarea } from "@/components/ui";
import { PageHeading, Panel } from "./StaffUI";
import CustomTripForm from "@/components/bookings/CustomTripForm";
import BookingWizard from "@/components/tour-packages/BookingWizard";
import type { TourPackage, VehicleType } from "@/lib/tour-packages/types";
import type { OperatorBookingContext } from "@/lib/staff/face-to-face";
import { isRecord } from "@/lib/admin/config";

type Customer = { id: string; name: string; phone: string | null };
export default function FaceToFaceBooking({ vehicleTypes, packages }: { vehicleTypes: VehicleType[]; packages: TourPackage[] }) {
  const [query,setQuery] = useState(""); const [customers,setCustomers] = useState<Customer[]>([]);
  const [customer,setCustomer] = useState<Customer | null>(null); const [reason,setReason] = useState("");
  const [type,setType] = useState("custom"); const [packageId,setPackageId] = useState("");
  const [context,setContext] = useState<OperatorBookingContext | null>(null);
  const [busy,setBusy] = useState(false); const [searched,setSearched] = useState(false); const [error,setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(),[]);
  async function search(event: FormEvent) {
    event.preventDefault(); if(query.trim().length < 3) return;
    abort.current?.abort(); const controller=new AbortController(); abort.current=controller;
    setBusy(true); setError(null); setCustomers([]); setSearched(false); setCustomer(null);
    try {
      const response=await fetch(`/api/staff/face-to-face/customers?q=${encodeURIComponent(query.trim())}`,{cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])});
      const body: unknown=await response.json();
      if(!response.ok) throw new Error(isRecord(body) && typeof body.message === "string" ? body.message : "Customer search is unavailable.");
      if(!Array.isArray(body) || !body.every(row => isRecord(row) && typeof row.id === "string" && typeof row.name === "string" && (row.phone === null || typeof row.phone === "string"))) throw new Error("The customer list could not be verified.");
      if(controller.signal.aborted) return;
      setCustomers(body as Customer[]); setSearched(true);
    } catch(failure) { if(!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Customer search is unavailable."); }
    finally { if(!controller.signal.aborted) setBusy(false); }
  }
  const selectedPackage=packages.find(item => item.id === packageId);
  return <div className="staff-operator-booking space-y-5"><PageHeading title="Create face-to-face booking" description="Choose an existing Customer, review their trip and submit an operator-issued quote. Payment and assignment happen separately." />
    {context ? <><Alert title="Face-to-face booking">Customer: {customer?.name}. {reason}</Alert>{type === "custom" ? <CustomTripForm vehicleTypes={vehicleTypes} operator={context} /> : selectedPackage && <BookingWizard tourPackage={selectedPackage} vehicleTypes={vehicleTypes} operator={context} />}</> : <Panel title="Customer and service"><div className="space-y-5 p-4">
      <form onSubmit={search} className="flex flex-wrap items-end gap-3"><label className="min-w-48 flex-1">Find an existing Customer<Input value={query} onChange={event => {abort.current?.abort();setBusy(false);setQuery(event.target.value);setCustomer(null);setCustomers([]);setSearched(false);}} minLength={3} maxLength={80} required placeholder="Name or phone number" /></label><Button type="submit" className="staff-button" disabled={busy}>{busy ? "Searching..." : "Search customers"}</Button></form>
      {busy && <WorkspaceSkeleton variant="lines" label="Searching customers" />}
      {error && <Alert variant="danger">{error}</Alert>}
      {searched && !customers.length && <p role="status">No active Customers matched. The Customer must first complete their account profile.</p>}
      {!!customers.length && <label>Customer<select value={customer?.id ?? ""} onChange={event => setCustomer(customers.find(item => item.id === event.target.value) ?? null)}><option value="">Choose a Customer</option>{customers.map(item => <option key={item.id} value={item.id}>{item.name}{item.phone ? ` (${item.phone})` : ""}</option>)}</select><small>Showing at most 20 matches. Refine the search if needed.</small></label>}
      <label>Booking service<select value={type} onChange={event => setType(event.target.value)}><option value="custom">Custom Trip</option><option value="package">Tour Package</option></select></label>
      {type === "package" && <label>Tour Package<select value={packageId} onChange={event => setPackageId(event.target.value)}><option value="">Choose an active package</option>{packages.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{!packages.length && <small>No active packages are available.</small>}</label>}
      <label>Operator note<Textarea value={reason} onChange={event => setReason(event.target.value)} minLength={3} maxLength={500} rows={3} placeholder="Explain the face-to-face request for the booking record." /></label>
      <Button className="staff-button" disabled={!customer || reason.trim().length < 3 || !vehicleTypes.length || (type === "package" && !selectedPackage)} onClick={() => {if(customer) setContext({customerUserId:customer.id,reason:reason.trim()});}}>Continue to trip details</Button>
    </div></Panel>}
  </div>;
}
