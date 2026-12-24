"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError, userMessage } from "@/lib/api/errors";
import { createDirectRoom, createGroupRoom } from "@/lib/api/rooms";
import { GROUP_TITLE_MAX, USERNAME_PATTERN } from "@/lib/limits";

export function NewChatPanel({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (roomId: string) => void;
}) {
  const [mode, setMode] = useState<"direct" | "group">("direct");
  const [username, setUsername] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setError(null);
    setPending(true);
    try {
      if (mode === "direct") {
        const peer = username.trim().toLowerCase();
        if (!USERNAME_PATTERN.test(peer)) {
          setError("Use 3-32 characters: a-z, 0-9, hyphen.");
          return;
        }
        const room = await createDirectRoom(peer);
        onCreated(room.id);
        return;
      }
      const nextTitle = title.trim();
      if (!nextTitle || nextTitle.length > GROUP_TITLE_MAX) {
        setError("Group title must be 1-80 characters.");
        return;
      }
      const room = await createGroupRoom(nextTitle);
      onCreated(room.id);
    } catch (caught) {
      if (isApiError(caught) && caught.fields.username) {
        setError(caught.fields.username);
      } else {
        setError(userMessage(caught, "Could not create the conversation."));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-chat-title"
        className="w-full max-w-md rounded-xl border bg-background p-4 shadow-lg"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="new-chat-title" className="text-sm font-medium">
            New conversation
          </h2>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="mb-4 flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={mode === "direct" ? "default" : "outline"}
            onClick={() => setMode("direct")}
          >
            Direct
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "group" ? "default" : "outline"}
            onClick={() => setMode("group")}
          >
            Group
          </Button>
        </div>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {mode === "direct" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="peer-username">Username</Label>
              <Input
                id="peer-username"
                value={username}
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="group-title">Title</Label>
              <Input
                id="group-title"
                value={title}
                maxLength={GROUP_TITLE_MAX}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
          )}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create"}
          </Button>
        </form>
      </div>
    </div>
  );
}
