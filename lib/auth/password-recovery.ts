export const recoveryRequestMessage = "If you have an account, check your inbox or spam for a reset link.";
export const recoveryCookieName = "roamigo_password_recovery";
export const recoveryCookiePath = "/api/auth/password-recovery";
export const validRecoveryTicket = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
export const validRecoveryHash = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{20,1024}$/.test(value);
export const validRecoveryAccessToken = (value: unknown): value is string => typeof value === "string" && value.length <= 8192 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);
export const validRecoveryRefreshToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{8,1024}$/.test(value);
export type RecoveryCredential = { tokenHash: string } | { accessToken: string; refreshToken: string };
export const recoveryDiagnosticCodes = new Set([
  "RECOVERY_INVALID", "RECOVERY_SIGNATURE_REJECTED", "RECOVERY_IDENTITY_REJECTED", "RECOVERY_EMAIL_UNCONFIRMED",
  "RECOVERY_SESSION_ALREADY_CLAIMED", "RECOVERY_REFRESH_REJECTED", "RECOVERY_SESSION_MISMATCH",
  "RECOVERY_AUTH_METHOD_REJECTED", "RECOVERY_PROVIDER_UNAVAILABLE", "RECOVERY_BACKEND_ROUTE_MISSING",
]);

export function recoveryHashFromFragment(fragment: string): string | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  if (params.getAll("type").length !== 1 || params.get("type") !== "recovery" || params.getAll("token_hash").length !== 1 ||
      [...params.keys()].some(key => key !== "type" && key !== "token_hash")) return null;
  const hash = params.get("token_hash");
  return validRecoveryHash(hash) ? hash : null;
}

export function inspectRecoveryFragment(fragment: string): { credential: RecoveryCredential | null; code: string } {
  const rejected = (code: string) => ({ credential: null, code });
  if (!fragment || fragment === "#") return rejected("LINK_NO_FRAGMENT");
  if (fragment.length > 16384) return rejected("LINK_TOO_LARGE");
  const hash = recoveryHashFromFragment(fragment);
  if (hash) return { credential: { tokenHash: hash }, code: "LINK_HASH_READY" };
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  if (params.has("error") || params.has("error_code")) return rejected("LINK_PROVIDER_ERROR");
  if ([...params.keys()].some(key => params.getAll(key).length !== 1)) return rejected("LINK_DUPLICATE_FIELDS");
  if (params.get("type") !== "recovery") return rejected("LINK_WRONG_TYPE");
  if (params.has("token_hash")) return rejected(params.has("access_token") || params.has("refresh_token") ? "LINK_MIXED_CREDENTIALS" : "LINK_INVALID_HASH");
  // Supabase adds an empty provider marker to its implicit-flow redirects.
  const allowed = new Set(["type", "access_token", "refresh_token", "expires_in", "expires_at", "token_type", "sb"]);
  if ([...params.keys()].some(key => !allowed.has(key))) return rejected("LINK_UNSUPPORTED_FIELDS");
  if (params.has("sb") && params.get("sb") !== "") return rejected("LINK_INVALID_PROVIDER_MARKER");
  const accessToken = params.get("access_token"), refreshToken = params.get("refresh_token");
  if (!validRecoveryAccessToken(accessToken)) return rejected("LINK_INVALID_ACCESS_TOKEN");
  if (!validRecoveryRefreshToken(refreshToken)) return rejected("LINK_INVALID_REFRESH_TOKEN");
  return { credential: { accessToken, refreshToken }, code: "LINK_SESSION_READY" };
}

export function recoveryCredentialFromFragment(fragment: string): RecoveryCredential | null {
  return inspectRecoveryFragment(fragment).credential;
}

export function recoveryRedirectPath(pathname: string, fragment: string): string | null {
  if (pathname === "/auth/reset-password" || fragment.length > 16384) return null;
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  // Routing is only a hint. The backend must prove recovery authority before issuing a ticket.
  return params.getAll("type").length === 1 && params.get("type") === "recovery" ? "/auth/reset-password" + fragment : null;
}

export async function recoveryRequest(action: "request" | "verify" | "reset" | "cancel", body: Record<string, string>) {
  const response = await fetch(`/api/auth/password-recovery/${action}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store",
  });
  const result: unknown = await response.json().catch(() => null);
  const record = result && typeof result === "object" ? result as Record<string, unknown> : null;
  return { ok: response.ok, status: response.status, restartRequired: record?.restartRequired === true,
    diagnosticCode: typeof record?.code === "string" && recoveryDiagnosticCodes.has(record.code) ? record.code : undefined,
    message: typeof record?.message === "string" ? record.message : "The recovery service could not confirm the request. Please try again." };
}
