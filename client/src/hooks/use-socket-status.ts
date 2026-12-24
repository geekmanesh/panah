"use client";

import { useSyncExternalStore } from "react";

import { getSocketStatus, subscribeSocketStatus, type SocketStatus } from "@/lib/ws/client";

export function useSocketStatus(): SocketStatus {
  return useSyncExternalStore(subscribeSocketStatus, getSocketStatus, () => "idle");
}
