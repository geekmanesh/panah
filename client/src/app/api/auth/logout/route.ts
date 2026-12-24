import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { djangoApiUrl, REFRESH_COOKIE } from "@/lib/auth/django";
import { rejectCrossOrigin } from "@/lib/auth/proxy";

export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) {
    return blocked;
  }
  const jar = await cookies();
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  const access = request.headers.get("authorization");
  if (refresh && access) {
    try {
      await fetch(`${djangoApiUrl()}/api/auth/logout/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: access,
        },
        body: JSON.stringify({ refresh }),
        cache: "no-store",
      });
    } catch {
      // Always clear the local cookie.
    }
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(REFRESH_COOKIE);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
