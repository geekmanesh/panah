export type RoomKind = "direct" | "group";

export type Room = {
  id: string;
  kind: RoomKind;
  title: string;
};

export type ChatMessage = {
  id: string;
  room_id: string;
  sender: { username: string };
  sequence: number;
  client_id?: string;
  body: string;
  created_at: string;
};

export type HistoryPage = {
  results: ChatMessage[];
  next_before_sequence: number | null;
  next_after_sequence: number | null;
};

export type ThreadItem = ChatMessage & {
  status: "sent" | "pending" | "failed";
};
