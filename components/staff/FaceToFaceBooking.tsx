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
  return <div className="staff-operator-booking"><PageHeading title="Create face-to-face booking" description="Choose a customer, set up their trip, then review the quote before submitting. Payment and assignment happen separately." action={<Button href="/staff/bookings" variant="outline">Back to bookings</Button>} />
    {busy && <WorkspaceSkeleton variant="lines" label="Searching customers" />}
    {context ? <><Alert title={`Booking for ${customer?.name}`}><p>{type === "custom" ? "Custom Trip" : selectedPackage?.name}</p><p className="booking-form-help">Operator note: {reason}</p></Alert>{type === "custom" ? <CustomTripForm vehicleTypes={vehicleTypes} operator={context} /> : selectedPackage && <BookingWizard tourPackage={selectedPackage} vehicleTypes={vehicleTypes} operator={context} />}</> : <div className="booking-setup-grid">
      <Panel title="1. Choose a customer" subtitle="Search existing customer accounts by name or phone number."><div className="staff-form-pad booking-form-stack">
        <form onSubmit={search} className="booking-customer-search"><label htmlFor="operator-customer-search">Customer name or phone<Input id="operator-customer-search" value={query} onChange={event => {abort.current?.abort();setBusy(false);setQuery(event.target.value);setCustomer(null);setCustomers([]);setSearched(false);}} minLength={3} maxLength={80} required placeholder="Enter at least 3 characters" /></label><Button type="submit" className="staff-button" disabled={busy || query.trim().length < 3}>{busy ? "Searching..." : "Search customers"}</Button></form>
        {error && <Alert variant="danger">{error}</Alert>}
        {searched && !customers.length && <Alert>No active customers matched. Try a different name or phone number. New customers must complete their account profile first.</Alert>}
        {!!customers.length && <label htmlFor="operator-customer">Matching customers<select id="operator-customer" value={customer?.id ?? ""} onChange={event => setCustomer(customers.find(item => item.id === event.target.value) ?? null)}><option value="">Choose a customer</option>{customers.map(item => <option key={item.id} value={item.id}>{item.name}{item.phone ? ` · ${item.phone}` : ""}</option>)}</select><span className="booking-form-help">Showing up to 20 matches. Refine your search if needed.</span></label>}
        {customer ? <div className="booking-selected-customer" role="status"><strong>{customer.name}</strong><p>{customer.phone || "No phone number recorded"}</p><p>Selected for this booking</p></div> : <p className="booking-form-help">Select a customer to enable the next step.</p>}
      </div></Panel>
      <Panel title="2. Set the service" subtitle="Choose the booking type and add the customer's request."><div className="staff-form-pad booking-form-stack">
        <label htmlFor="operator-service">Booking service<select id="operator-service" value={type} onChange={event => setType(event.target.value)}><option value="custom">Custom Trip</option><option value="package">Tour Package</option></select></label>
        {type === "package" && <label htmlFor="operator-package">Tour package<select id="operator-package" value={packageId} onChange={event => setPackageId(event.target.value)}><option value="">Choose an active package</option>{packages.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{!packages.length && <span className="booking-form-help">No active packages are available.</span>}</label>}
        <label htmlFor="operator-note">Operator note<Textarea id="operator-note" value={reason} onChange={event => setReason(event.target.value)} minLength={3} maxLength={500} rows={4} aria-describedby="operator-note-help" placeholder="Record the customer's request or agreed arrangements." /><span id="operator-note-help" className="booking-form-help">Saved with the booking. Enter 3–500 characters.</span></label>
        <Button className="staff-button" disabled={!customer || reason.trim().length < 3 || !vehicleTypes.length || (type === "package" && !selectedPackage)} onClick={() => {if(customer) setContext({customerUserId:customer.id,reason:reason.trim()});}}>Continue to trip details</Button>
        {!vehicleTypes.length && <Alert variant="warning">No vehicle categories are available. Booking cannot continue.</Alert>}
      </div></Panel>
    </div>}
  </div>;
}
