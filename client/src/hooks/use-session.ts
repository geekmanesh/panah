"use client";

import { useSyncExternalStore } from "react";

import { getSessionSnapshot, subscribeSession, type SessionSnapshot } from "@/lib/auth/session";

const empty: SessionSnapshot = { access: null, username: null };

export function useSession(): SessionSnapshot {
  return useSyncExternalStore(subscribeSession, getSessionSnapshot, () => empty);
}
