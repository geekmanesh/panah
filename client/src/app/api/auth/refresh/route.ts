import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { djangoApiUrl, REFRESH_COOKIE, refreshCookieOptions } from "@/lib/auth/django";

type RefreshResult =
  | { ok: true; access: string; refresh?: string }
  | { ok: false };

const inflight = new Map<string, Promise<RefreshResult>>();

async function rotate(refresh: string): Promise<RefreshResult> {
  const upstream = await fetch(`${djangoApiUrl()}/api/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  const data = (await upstream.json()) as { access?: string; refresh?: string };
  if (!upstream.ok || !data.access) {
    return { ok: false };
  }
  return { ok: true, access: data.access, refresh: data.refresh };
}

export async function POST() {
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
  return response;
}
