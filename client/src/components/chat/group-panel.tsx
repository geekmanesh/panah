"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError, userMessage } from "@/lib/api/errors";
import { addRoomMember, removeRoomMember } from "@/lib/api/rooms";
import { USERNAME_PATTERN } from "@/lib/limits";

export function GroupPanel({
  roomId,
  username,
  onLeft,
}: {
  roomId: string;
  username: string;
  onLeft: () => void;
}) {
  const [member, setMember] = useState("");
  const [removeName, setRemoveName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run(action: () => Promise<void>) {
    setError(null);
    setPending(true);
    try {
      await action();
    } catch (caught) {
      if (isApiError(caught) && caught.fields.username) {
        setError(caught.fields.username);
      } else {
        setError(userMessage(caught, "Could not update members."));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="border-b px-4 py-3">
      <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Group</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const next = member.trim().toLowerCase();
            if (!USERNAME_PATTERN.test(next)) {
              setError("Use 3-32 characters: a-z, 0-9, hyphen.");
              return;
            }
            void run(async () => {
              await addRoomMember(roomId, next);
              setMember("");
            });
          }}
        >
          <Label htmlFor="add-member">Add member</Label>
          <div className="flex gap-2">
            <Input
              id="add-member"
              value={member}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setMember(event.target.value)}
            />
            <Button type="submit" size="sm" disabled={pending}>
              Add
            </Button>
          </div>
        </form>
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const next = removeName.trim().toLowerCase();
            if (!USERNAME_PATTERN.test(next)) {
              setError("Use 3-32 characters: a-z, 0-9, hyphen.");
              return;
            }
            void run(async () => {
              await removeRoomMember(roomId, next);
              setRemoveName("");
              if (next === username) {
                onLeft();
              }
            });
          }}
        >
          <Label htmlFor="remove-member">Remove member</Label>
          <div className="flex gap-2">
            <Input
              id="remove-member"
              value={removeName}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setRemoveName(event.target.value)}
            />
            <Button type="submit" size="sm" variant="outline" disabled={pending}>
              Remove
            </Button>
          </div>
        </form>
      </div>
      <div className="mt-3">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() =>
            void run(async () => {
              await removeRoomMember(roomId, username);
              onLeft();
            })
          }
        >
          Leave group
        </Button>
      </div>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
