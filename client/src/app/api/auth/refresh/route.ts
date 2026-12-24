import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { djangoApiUrl, REFRESH_COOKIE, refreshCookieOptions } from "@/lib/auth/django";
import { readUpstreamJson, rejectCrossOrigin } from "@/lib/auth/proxy";

type RefreshResult =
  | { ok: true; access: string; refresh?: string }
  | { ok: false };

const inflight = new Map<string, Promise<RefreshResult>>();

async function rotate(refresh: string): Promise<RefreshResult> {
  let upstream: Response;
  try {
    upstream = await fetch(`${djangoApiUrl()}/api/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
    });
  } catch {
    return { ok: false };
  }
  const data = await readUpstreamJson(upstream);
  const access = typeof data.access === "string" ? data.access : null;
  const nextRefresh = typeof data.refresh === "string" ? data.refresh : undefined;
  if (!upstream.ok || !access) {
    return { ok: false };
  }
  return { ok: true, access, refresh: nextRefresh };
}

export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) {
    return blocked;
  }
  const jar = await cookies();
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  if (!refresh) {
    return NextResponse.json({ detail: "Invalid credentials" }, { status: 401 });
  }
  let pending = inflight.get(refresh);
  if (!pending) {
    pending = rotate(refresh).finally(() => {
      inflight.delete(refresh);
    });
    inflight.set(refresh, pending);
  }
  const result = await pending;
  if (!result.ok) {
    const response = NextResponse.json({ detail: "Invalid credentials" }, { status: 401 });
    response.cookies.delete(REFRESH_COOKIE);
    return response;
  }
  const response = NextResponse.json({ access: result.access });
  if (result.refresh) {
    response.cookies.set(REFRESH_COOKIE, result.refresh, refreshCookieOptions());
  }
  response.headers.set("Cache-Control", "no-store");
  return response;
}
