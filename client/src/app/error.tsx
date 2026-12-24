"use client";

import { useEffect } from "react";

import { StatusView } from "@/components/feedback/status-view";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error.name);
  }, [error]);

  return (
    <StatusView
      title="Something went wrong"
      description="The page could not be shown. You can try again."
      tone="error"
      actionLabel="Try again"
      onAction={retry}
    />
  );
}
