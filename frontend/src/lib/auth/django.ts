export const REFRESH_COOKIE = "panah_refresh";

export function djangoApiUrl(): string {
  return process.env.DJANGO_API_URL ?? "http://localhost:8000";
}

export function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}
