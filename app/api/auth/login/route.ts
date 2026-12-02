import {
  isAdminWorkspacePath,
  isStaffRole,
  isStaffWorkspacePath,
  loginDestination,
} from "@/lib/auth/roles";
import { NextResponse } from "next/server";
import { backendRequest, BackendRequestError } from "@/lib/api/backend";
import { setAccessToken } from "@/lib/auth/session";
import {
  isRecord,
  parseAuthenticationResponse,
  parseSessionUser,
} from "@/lib/auth/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function isCrossOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  return Boolean(origin && origin !== new URL(process.env.APP_ORIGIN || request.url).origin);
}

export async function POST(request: Request) {
  if (isCrossOriginRequest(request)) {
    return errorResponse("The request origin is not allowed.", 403);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse("Enter a valid email address and password.", 400);
  }

  if (!isRecord(body)) {
    return errorResponse("Enter a valid email address and password.", 400);
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!EMAIL_PATTERN.test(email) || !password || password.length > 1024) {
    return errorResponse("Enter a valid email address and password.", 400);
  }

  try {
    const backendResponse = await backendRequest<unknown>("auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const login = parseAuthenticationResponse(backendResponse);

    if (!login?.accessToken) {
      return errorResponse("The login service returned an invalid response.", 502);
    }

    // Profile completion uses token-only authentication on the backend.
    if (login.requiresProfile && login.nextStep === "COMPLETE_PROFILE") {
      await setAccessToken(login.accessToken, login.expiresIn);
      return NextResponse.json(
        {
          user: login.user,
          requiresProfile: true,
          nextStep: login.nextStep,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const profile = parseSessionUser(await backendRequest<unknown>("auth/me", {
      headers: { Authorization: `Bearer ${login.accessToken}` },
    }));
    if (!profile || profile.id !== login.user.id) {
      return errorResponse("Unable to verify your account. Please try again.", 502);
    }
    const requestedDestination =
      typeof body.next === "string" ? body.next : undefined;

    if (
      isStaffWorkspacePath(requestedDestination) &&
      !isStaffRole(profile.role)
    ) {
      return errorResponse(
        "This account does not have access to the staff workspace.",
        403,
      );
    }

    if (isAdminWorkspacePath(requestedDestination) && profile.role !== "ADMIN") {
      return errorResponse("This account does not have administrator access.", 403);
    }

    const redirectTo = loginDestination(profile.role, requestedDestination);

    await setAccessToken(login.accessToken, login.expiresIn);

    return NextResponse.json(
      {
        user: login.user,
        requiresProfile: login.requiresProfile,
        nextStep: login.nextStep,
        redirectTo,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BackendRequestError) {
      if (error.status === 401) {
        return errorResponse("Incorrect email address or password.", 401);
      }

      if (error.status === 403) {
        return errorResponse(
          "This account is not available. Please contact Planet J staff.",
          403,
        );
      }

      if (error.status === 429) {
        return errorResponse(
          "Too many login attempts. Please wait and try again.",
          429,
        );
      }
    }

    return errorResponse(
      "The login service is temporarily unavailable. Please try again.",
      503,
    );
  }
}
