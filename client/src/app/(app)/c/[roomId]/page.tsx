import { Suspense } from "react";

import { Conversation } from "@/components/chat/conversation";
import { StatusView } from "@/components/feedback/status-view";

export const instant = false;

export default function RoomPage({ params }: PageProps<"/c/[roomId]">) {
  return (
    <Suspense fallback={<StatusView title="Loading conversation…" />}>
      <RoomBody params={params} />
    </Suspense>
  );
}

async function RoomBody({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  return <Conversation roomId={roomId} />;
}
