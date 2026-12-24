export type Session = {
  access: string;
  username: string;
};

export type SessionSnapshot = {
  access: string | null;
  username: string | null;
};

let accessToken: string | null = null;
let username: string | null = null;
let snapshot: SessionSnapshot = { access: null, username: null };
const listeners = new Set<() => void>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function getUsername(): string | null {
  return username;
}

export function getSessionSnapshot(): SessionSnapshot {
  return snapshot;
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setSession(session: Session | null): void {
  accessToken = session?.access ?? null;
  username = session?.username ?? null;
  snapshot = { access: accessToken, username };
  for (const listener of listeners) {
    listener();
  }
}
