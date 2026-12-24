import { ApiError, readApiError } from "@/lib/api/errors";
import { getAccessToken, setSession } from "@/lib/auth/session";

type AuthSuccess = {
  access: string;
  username: string;
};

export async function submitAuth(
  mode: "login" | "register",
  values: { username: string; password: string },
): Promise<AuthSuccess> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server.");
  }

  if (!response.ok) {
    throw await readApiError(response);
  }

  let data: { access?: string; username?: string };
  try {
    data = (await response.json()) as { access?: string; username?: string };
  } catch {
    throw new ApiError(response.status, "The server returned an unreadable response.");
  }
  if (!data.access || !data.username) {
    throw new ApiError(response.status, "Could not start a session.");
  }
  const session = { access: data.access, username: data.username };
  setSession(session);
  return session;
}

export async function logoutSession(): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${getAccessToken() ?? ""}` },
      cache: "no-store",
    });
  } catch {
    // Cookie clear is best-effort; local session still ends.
  }
  setSession(null);
}
