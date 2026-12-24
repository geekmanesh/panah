import { NextResponse } from "next/server";

import { djangoApiUrl, REFRESH_COOKIE, refreshCookieOptions } from "@/lib/auth/django";
import { readUpstreamJson, rejectCrossOrigin, unavailable } from "@/lib/auth/proxy";

export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) {
    return blocked;
  }
  const body = await request.text();
  let upstream: Response;
  try {
    upstream = await fetch(`${djangoApiUrl()}/api/auth/register/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      cache: "no-store",
    });
  } catch {
    return unavailable();
  }
  const data = await readUpstreamJson(upstream);
  const username = typeof data.username === "string" ? data.username : null;
  const access = typeof data.access === "string" ? data.access : null;
  const refresh = typeof data.refresh === "string" ? data.refresh : null;
  if (!upstream.ok || !access || !refresh || !username) {
    return NextResponse.json(data, { status: upstream.status || 400 });
  }
  const response = NextResponse.json({ username, access });
  response.cookies.set(REFRESH_COOKIE, refresh, refreshCookieOptions());
  response.headers.set("Cache-Control", "no-store");
  return response;
}
