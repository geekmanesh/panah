# ADR 0003: Next.js App Router with shadcn/ui and Tailwind

## Status

Accepted — December 2026

## Context

The team did not have a fixed UI preference and asked for a **maintainable, clean** frontend.

## Decision

- **Next.js** with **App Router** and **TypeScript**
- **Tailwind CSS** for styling
- **shadcn/ui** for accessible components (Radix primitives, code owned in repo)
- **TanStack Query** for REST data
- **Native WebSocket** client with a small internal helper module

No analytics or social SDKs in the default template.

## Consequences

- **Positive**: Large community; predictable patterns; chat UI built from ScrollArea, Input, Button, Avatar.
- **Negative**: shadcn is copy-paste maintenance on upgrades; need discipline to keep `components/ui` dumb.
- **Follow-up**: Run `create-next-app` in `frontend/`, initialize shadcn, add auth and inbox routes per [frontend.md](../frontend.md).