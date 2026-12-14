import { Suspense } from "react";

import { RoomView } from "@/components/chat/room-view";

export const instant = false;

export default function RoomPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Loading…</p>}>
      <RoomView />
    </Suspense>
  );
}
