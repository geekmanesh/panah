import { API_URL } from "@/lib/config";
import { ApiError, readApiError } from "@/lib/api/errors";
import { getAccessToken, setSession } from "@/lib/auth/session";

let refreshInFlight: Promise<boolean> | null = null;

async function refreshAccess(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function doRefresh(): Promise<boolean> {
  let response: Response;
  try {
    response = await fetch("/api/auth/refresh", { method: "POST", cache: "no-store" });
  } catch {
    setSession(null);
    return false;
  }
  if (!response.ok) {
    setSession(null);
    return false;
  }
  let access: string;
  try {
    const data = (await response.json()) as { access?: string };
    if (!data.access) {
      setSession(null);
      return false;
    }
    access = data.access;
  } catch {
    setSession(null);
    return false;
  }
  let me: Response;
  try {
    me = await fetch(`${API_URL}/api/users/me/`, {
      headers: { Authorization: `Bearer ${access}` },
      cache: "no-store",
    });
  } catch {
    setSession(null);
    return false;
  }
  if (!me.ok) {
    setSession(null);
    return false;
  }
  try {
    const user = (await me.json()) as { username?: string };
    if (!user.username) {
      setSession(null);
      return false;
    }
    setSession({ access, username: user.username });
    return true;
  } catch {
    setSession(null);
    return false;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const send = (token: string | null) => {
    const headers = new Headers(init?.headers);
    if (init?.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });
  };

  let response: Response;
  try {
    response = await send(getAccessToken());
  } catch {
    throw new ApiError(0, "Cannot reach the server.");
  }

  if (response.status === 401) {
    const refreshed = await refreshAccess();
    if (refreshed) {
      try {
        response = await send(getAccessToken());
      } catch {
        throw new ApiError(0, "Cannot reach the server.");
      }
    }
  }

  if (response.status === 401) {
    setSession(null);
    throw new ApiError(401, "Please sign in again.");
  }

  if (!response.ok) {
    throw await readApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(response.status, "The server returned an unreadable response.");
  }
}

export async function restoreSession(): Promise<boolean> {
  if (getAccessToken()) {
    return true;
  }
  return refreshAccess();
}

export async function refreshSession(): Promise<boolean> {
  return refreshAccess();
}
