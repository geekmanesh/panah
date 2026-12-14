import { NextResponse } from "next/server";

import { djangoApiUrl, REFRESH_COOKIE, refreshCookieOptions } from "@/lib/auth/django";

export async function POST(request: Request) {
  const body = await request.text();
  const upstream = await fetch(`${djangoApiUrl()}/api/auth/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  const data = (await upstream.json()) as {
    username?: string;
    access?: string;
    refresh?: string;
  };
  if (!upstream.ok || !data.access || !data.refresh || !data.username) {
    return NextResponse.json(data, { status: upstream.status });
  }
  const response = NextResponse.json({
    username: data.username,
    access: data.access,
  });
  response.cookies.set(REFRESH_COOKIE, data.refresh, refreshCookieOptions());
  return response;
}
