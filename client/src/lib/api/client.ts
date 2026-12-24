import { getAccessToken, setSession } from "@/lib/auth/session";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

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
  const response = await fetch("/api/auth/refresh", { method: "POST" });
  if (!response.ok) {
    setSession(null);
    return false;
  }
  const data = (await response.json()) as { access: string };
  const me = await fetch(`${apiUrl}/api/users/me/`, {
    headers: { Authorization: `Bearer ${data.access}` },
  });
  if (!me.ok) {
    setSession(null);
    return false;
  }
  const user = (await me.json()) as { username: string };
  setSession({ access: data.access, username: user.username });
  return true;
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
    return fetch(`${apiUrl}${path}`, { ...init, headers });
  };

  let response = await send(getAccessToken());
  if (response.status === 401) {
    const refreshed = await refreshAccess();
    if (refreshed) {
      response = await send(getAccessToken());
    }
  }
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) {
        detail = body.detail;
      }
    } catch {
      detail = response.statusText;
    }
    throw new ApiError(response.status, detail);
  }
  return response.json() as Promise<T>;
}

export async function restoreSession(): Promise<boolean> {
  if (getAccessToken()) {
    return true;
  }
  return refreshAccess();
}
