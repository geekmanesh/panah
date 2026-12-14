import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { djangoApiUrl, REFRESH_COOKIE, refreshCookieOptions } from "@/lib/auth/django";

export async function POST() {
  const jar = await cookies();
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  if (!refresh) {
    return NextResponse.json({ detail: "Invalid credentials" }, { status: 401 });
  }
  const upstream = await fetch(`${djangoApiUrl()}/api/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  const data = (await upstream.json()) as { access?: string; refresh?: string };
  if (!upstream.ok || !data.access) {
    const response = NextResponse.json({ detail: "Invalid credentials" }, { status: 401 });
    response.cookies.delete(REFRESH_COOKIE);
    return response;
  }
  const response = NextResponse.json({ access: data.access });
  if (data.refresh) {
    response.cookies.set(REFRESH_COOKIE, data.refresh, refreshCookieOptions());
  }
  return response;
}
