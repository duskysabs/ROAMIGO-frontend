"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import { Alert, Button } from "@/components/ui";
import StaffIcon from "@/components/staff/StaffIcon";
import { initials, MAX_PHOTO_BYTES, PHOTO_TYPES, photoUrl, type PhotoResource } from "@/lib/admin/record-photos";

type PhotoProps = { resource: PhotoResource; id: string; name: string; compact?: boolean; version?: number; onLoaded?: (exists: boolean) => void };
export function RecordPhoto({ resource, id, name, compact = false, version = 0, onLoaded }: PhotoProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const vehicle = resource === "vehicles";
  return <div className={`record-photo ${vehicle ? "record-photo-vehicle" : "record-photo-person"}${compact ? " record-photo-compact" : ""}${!loaded ? " record-photo-empty" : ""}`}>
    {!loaded && <span role="img" aria-label={vehicle ? "No vehicle photo available" : `No portrait available for ${name}`} className="record-photo-fallback">{vehicle ? <><StaffIcon name="fleet" />{!compact && <span>No Vehicle Photo</span>}</> : initials(name)}</span>}{!failed && <Image unoptimized aria-hidden={!loaded} src={photoUrl(resource, id) + "?v=" + version} alt={vehicle ? `${name}, vehicle photo` : `${name}, portrait`} width={vehicle ? 1600 : 512} height={vehicle ? 1200 : 512} style={{ opacity: loaded ? 1 : 0 }} onLoad={() => { setLoaded(true); onLoaded?.(true); }} onError={() => { setFailed(true); onLoaded?.(false); }} />}
  </div>;
}
export function RecordIdentity({ resource, id, name, description, children }: PhotoProps & { description: string; children?: ReactNode }) {
  return <section className={`record-identity ${resource === "vehicles" ? "record-identity-vehicle" : ""}`} aria-label={resource === "vehicles" ? "Vehicle Summary" : "Profile Summary"}>
    <RecordPhoto resource={resource} id={id} name={name} />
    <div className="record-identity-copy"><h3>{name}</h3><p>{description}</p>{children && <div className="record-identity-status">{children}</div>}</div>
  </section>;
}
export function RecordPhotoEditor({ resource, id, name, disabled, onBusyChange }: PhotoProps & { disabled: boolean; onBusyChange: (busy: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [exists, setExists] = useState(false);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  async function save(file?: File) {
    if (inFlight.current || disabled) return;
    setError(""); setMessage("");
    if (file && (!(PHOTO_TYPES as readonly string[]).includes(file.type) || file.size > MAX_PHOTO_BYTES || file.size === 0)) {
      setError("Choose a JPEG, PNG or WebP photo, 5 MB or smaller."); return;
    }
    inFlight.current = true; setBusy(true); onBusyChange(true);
    try {
      const response = await fetch(photoUrl(resource, id), { method: file ? "PUT" : "DELETE", ...(file ? { headers: { "Content-Type": file.type }, body: file } : {}), signal: AbortSignal.timeout(30000) });
      const result: unknown = await response.json();
      if (!response.ok || !result || typeof result !== "object" || !(file ? "saved" in result && result.saved === true : "removed" in result && result.removed === true)) {
        throw new Error(result && typeof result === "object" && "message" in result && typeof result.message === "string" ? result.message : "The photo change could not be confirmed.");
      }
      setExists(Boolean(file)); setVersion(value => value + 1); setConfirmRemove(false);
      setMessage(file ? "Photo saved." : "Photo removed.");
    } catch (failure) {
      setError((failure instanceof Error ? failure.message : "The photo could not be saved.") + " Reopen the record to check the saved photo before retrying.");
    } finally { inFlight.current = false; setBusy(false); onBusyChange(false); }
  }
  return <section className="record-photo-editor" aria-label="Record Photo">
    <h3>Photo</h3><div className="record-photo-editor-controls"><RecordPhoto key={version} resource={resource} id={id} name={name} compact version={version} onLoaded={setExists} /><div>
      <div className="record-photo-actions"><Button type="button" size="sm" variant="outline" disabled={disabled || busy} onClick={() => input.current?.click()}>{busy ? "Saving Photo..." : exists ? "Replace Photo" : "Upload Photo"}</Button>{exists && <Button type="button" size="sm" variant="quiet" disabled={disabled || busy} onClick={() => setConfirmRemove(true)}>Remove Photo</Button>}</div>
      <p>JPEG, PNG or WebP. Maximum 5 MB.</p><p>Photo changes save immediately, separately from the form.</p>{resource === "drivers" && <p>This portrait is shared with the linked staff profile.</p>}
      <input ref={input} type="file" hidden tabIndex={-1} aria-label="Choose Record Photo" accept="image/jpeg,image/png,image/webp" disabled={disabled || busy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void save(file); }} />
    </div></div>
    {confirmRemove && <div className="record-photo-confirm"><p>Remove this photo? {resource === "vehicles" ? "The vehicle placeholder will appear." : "Initials will appear on the staff and linked driver profiles."}</p><div className="record-photo-actions"><Button type="button" size="sm" disabled={busy || disabled} onClick={() => void save()}>Confirm Removal</Button><Button type="button" size="sm" variant="quiet" disabled={busy} onClick={() => setConfirmRemove(false)}>Keep Photo</Button></div></div>}
    {error && <Alert variant="danger">{error}</Alert>}{message && <p role="status" className="record-photo-message">{message}</p>}
  </section>;
}
