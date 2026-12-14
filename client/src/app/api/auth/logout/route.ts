import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { djangoApiUrl, REFRESH_COOKIE } from "@/lib/auth/django";

export async function POST(request: Request) {
  const jar = await cookies();
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  const access = request.headers.get("authorization");
  if (refresh && access) {
    await fetch(`${djangoApiUrl()}/api/auth/logout/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: access,
      },
      body: JSON.stringify({ refresh }),
    });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(REFRESH_COOKIE);
  return response;
}
