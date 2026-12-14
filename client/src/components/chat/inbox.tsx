"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { apiFetch, restoreSession } from "@/lib/api/client";
import { getAccessToken, getUsername, setSession, subscribeSession } from "@/lib/auth/session";

type Room = {
  id: string;
  kind: string;
  title: string;
};

function useUsername(): string | null {
  return useSyncExternalStore(subscribeSession, getUsername, () => null);
}

export function Inbox() {
  const router = useRouter();
  const username = useUsername();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    restoreSession().finally(() => {
      if (!cancelled) {
        setReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (ready && !getAccessToken()) {
      router.replace("/login");
    }
  }, [ready, username, router]);

  const rooms = useQuery({
    queryKey: ["rooms", username],
    enabled: ready && Boolean(username),
    queryFn: () => apiFetch<Room[]>("/api/rooms/"),
  });

  async function logout() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${getAccessToken() ?? ""}` },
    });
    setSession(null);
    router.replace("/login");
  }

  if (!ready || !username) {
    return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Signed in as</p>
          <h1 className="text-xl font-medium">{username}</h1>
        </div>
        <Button variant="outline" type="button" onClick={logout}>
          Log out
        </Button>
      </header>
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Conversations</h2>
        {rooms.isLoading ? <p className="text-sm text-muted-foreground">Loading rooms…</p> : null}
        {rooms.isError ? (
          <p className="text-sm text-destructive">Could not load conversations.</p>
        ) : null}
        {rooms.data?.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            No conversations yet.
          </p>
        ) : null}
        <ul className="flex flex-col gap-2">
          {rooms.data?.map((room) => (
            <li key={room.id}>
              <Link className="block rounded-lg border px-3 py-2 text-sm" href={`/c/${room.id}`}>
                {room.title || room.kind}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
