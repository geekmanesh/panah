import { NextResponse } from "next/server";

export function rejectCrossOrigin(request: Request): NextResponse | null {
  const origin = request.headers.get("origin");
  if (!origin) {
    return null;
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    if (host && new URL(origin).host === host) {
      return null;
    }
  } catch {
    // Fall through to the closed failure.
  }
  return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
}

export async function readUpstreamJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
  } catch {
    // Opaque upstream failure.
  }
  return {};
}

export function unavailable(): NextResponse {
  return NextResponse.json({ detail: "Cannot reach the server." }, { status: 502 });
}
