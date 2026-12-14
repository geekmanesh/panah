"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

export function RoomView() {
  const params = useParams<{ roomId: string }>();
  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 p-6">
      <Link className="text-sm text-muted-foreground underline" href="/">
        Back
      </Link>
      <h1 className="text-xl font-medium">Conversation</h1>
      <p className="text-sm text-muted-foreground">Room {params.roomId}</p>
    </main>
  );
}
