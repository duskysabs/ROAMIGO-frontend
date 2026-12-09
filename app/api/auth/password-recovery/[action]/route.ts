import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { backendRequest, BackendRequestError } from "@/lib/api/backend";
import { clearAccessToken } from "@/lib/auth/session";
import { signupPasswordHint, validSignupPassword } from "@/lib/auth/password";
import { recoveryCookieName, recoveryCookiePath, recoveryRequestMessage, recoveryDiagnosticCodes, validRecoveryHash, validRecoveryTicket, validRecoveryAccessToken, validRecoveryRefreshToken } from "@/lib/auth/password-recovery";

const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const record = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const reply = (message: string, status: number, restartRequired = false, code?: string) => NextResponse.json({ message, ...(restartRequired ? { restartRequired } : {}), ...(code && recoveryDiagnosticCodes.has(code) ? { code } : {}) }, { status, headers: { ...headers, ...(status === 429 ? { "Retry-After": "60" } : {}) } });
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: recoveryCookiePath };
async function clearRecovery() { (await cookies()).set(recoveryCookieName, "", { ...cookieOptions, maxAge: 0 }); }
type Context = { params: Promise<{ action: string }> };

async function readBody(request: Request, limit: number): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new RangeError(); }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally { reader.releaseLock(); }
}

export async function GET(_request: Request, context: Context) {
  if ((await context.params).action !== "status") return reply("Not found.", 404);
  const ticket = (await cookies()).get(recoveryCookieName)?.value;
  return NextResponse.json({ ready: validRecoveryTicket(ticket) }, { headers });
}

export async function POST(request: Request, context: Context) {
  const action = (await context.params).action;
  if (!["request", "verify", "reset", "cancel"].includes(action)) return reply("Not found.", 404);
  try {
    if (request.headers.get("origin") !== new URL(process.env.APP_ORIGIN || request.url).origin) return reply("The request origin is not allowed.", 403);
  } catch { return reply("The recovery service is not configured.", 503); }
  let body: unknown;
  try { body = await readBody(request, action === "verify" ? 16384 : 4096); }
  catch (error) { return reply(error instanceof RangeError ? "The request is too large." : "Enter valid recovery details.", error instanceof RangeError ? 413 : 400); }
  if (action === "cancel") {
    if (!record(body) || Object.keys(body).length) return reply("Enter valid recovery details.", 400);
    await clearRecovery();
    return NextResponse.json({ success: true }, { headers });
  }
  const allowedKeys = action === "request" ? ["email"] : action === "verify" ? ["tokenHash", "accessToken", "refreshToken"] : ["password"];
  if (!record(body) || Object.keys(body).some(key => !allowedKeys.includes(key))) return reply("Enter valid recovery details.", 400);
  const store = await cookies();
  let payload: Record<string, string>;
  if (action === "request") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply("Enter a valid email address.", 400);
    payload = { email };
  } else if (action === "verify") {
    if (validRecoveryHash(body.tokenHash) && body.accessToken === undefined && body.refreshToken === undefined) payload = { tokenHash: body.tokenHash };
    else if (body.tokenHash === undefined && validRecoveryAccessToken(body.accessToken) && validRecoveryRefreshToken(body.refreshToken)) payload = { accessToken: body.accessToken, refreshToken: body.refreshToken };
    else return reply("This reset link is invalid. Request a new link.", 400, true);
    await clearRecovery();
  } else {
    const ticket = store.get(recoveryCookieName)?.value;
    if (!validRecoveryTicket(ticket)) return reply("This reset session has expired. Request a new link.", 401, true);
    if (typeof body.password !== "string" || !validSignupPassword(body.password)) return reply(signupPasswordHint, 400);
    payload = { ticket, password: body.password };
  }
  try {
    const result = await backendRequest<unknown>(`auth/password-recovery/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    if (action === "request") return reply(recoveryRequestMessage, 202);
    if (action === "verify") {
      if (!record(result) || !validRecoveryTicket(result.ticket) || typeof result.expiresIn !== "number" ||
          !Number.isInteger(result.expiresIn) || result.expiresIn < 1 || result.expiresIn > 600) return reply("The recovery service returned an invalid response. Request a new link.", 502, true);
      store.set(recoveryCookieName, result.ticket, { ...cookieOptions, maxAge: result.expiresIn });
      return NextResponse.json({ success: true }, { headers });
    }
    if (!record(result) || result.success !== true) throw new Error("Invalid reset response");
    await clearRecovery();
    await clearAccessToken();
    return reply("Password updated. Log in with your new password.", 200);
  } catch (error) {
    if (error instanceof BackendRequestError) {
      if (error.status === 404) return reply("The running backend does not have the recovery endpoint. Restart it with the latest code.", 503, false, "RECOVERY_BACKEND_ROUTE_MISSING");
      if (error.status === 429) return reply("Too many recovery attempts. Wait a minute before trying again.", 429);
      if (error.status === 401 || error.status === 400) {
        if (action !== "request") await clearRecovery();
        const code = action !== "request" && record(error.body) && typeof error.body.code === "string" && recoveryDiagnosticCodes.has(error.body.code) ? error.body.code : undefined;
        return reply(action === "request" ? "Enter a valid email address." : action === "reset" ? "The update could not be confirmed. Try logging in with your new password, or request a new link and choose a different password." : "This reset link is invalid, expired or already used. Request a new link.", error.status, action !== "request", code);
      }
    }
    return reply(action === "reset" ? "The update could not be confirmed. Try logging in with your new password before requesting another reset link." : "Password recovery is temporarily unavailable. Please try again shortly.", 503);
  }
}
