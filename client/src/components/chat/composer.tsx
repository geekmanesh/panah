"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MESSAGE_MAX } from "@/lib/limits";

export function Composer({
  disabled,
  onSend,
}: {
  disabled?: boolean;
  onSend: (body: string) => Promise<void>;
}) {
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const remaining = MESSAGE_MAX - body.length;

  async function submit() {
    const next = body.trim();
    if (!next || pending || disabled) {
      return;
    }
    setPending(true);
    try {
      await onSend(next);
      setBody("");
    } catch {
      // The conversation view already shows the send error.
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="border-t p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex items-end gap-2">
        <Textarea
          value={body}
          maxLength={MESSAGE_MAX}
          placeholder="Write a message"
          aria-label="Message"
          disabled={disabled || pending}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
        />
        <Button type="submit" disabled={disabled || pending || body.trim().length === 0}>
          Send
        </Button>
      </div>
      {remaining < 200 ? (
        <p className="mt-1 text-right text-[11px] text-muted-foreground">{remaining} left</p>
      ) : null}
    </form>
  );
}
