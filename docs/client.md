# Client

Panah’s UI is a **Next.js** application in `client/`, speaking to the NestJS API over **REST** and **WebSocket**. The inbox, conversation view, and `lib/ws` helper are live. This stack was chosen for maintainability, typing, and a clean default look without a heavy custom design system. Product work here starts after the server API for that slice exists ([ADR 0008](adr/0008-nestjs-ddd.md)). The auth Route Handlers and `DJANGO_API_URL` name are unchanged; that variable is the API base URL.

## Stack

| Piece | Choice | Why |
| --- | --- | --- |
| Framework | **Next.js** (App Router) | Layouts, code splitting, route groups for auth vs app |
| Language | **TypeScript** | Safer API contracts with backend |
| Styling | **Tailwind CSS** | Consistent spacing/typography; fast iteration |
| Components | **shadcn/ui** | Copy-in components (Radix + Tailwind), no opaque runtime UI lib |
| Server state | **TanStack Query** | Cache, pagination, retries for REST |
| Real-time | **Native WebSocket** | Thin `lib/ws` wrapper |
| Forms | **react-hook-form** + **zod** | Login/register validation |
| Icons | **lucide-react** | Matches shadcn ecosystem |

## UX layout (MVP)

```
┌─────────────────────────────────────────────┐
│  App shell (authenticated)                   │
├──────────────┬──────────────────────────────┤
│  Room list   │  Message thread               │
│  (search     │  - scrollable history         │
│   optional)  │  - composer fixed bottom      │
│              │  - connection status chip     │
└──────────────┴──────────────────────────────┘
```

- **Density**: comfortable reading (`text-sm` / `text-base`), clear focus states for keyboard users.
- **Theme**: neutral zinc/slate light mode first; dark mode via `next-themes` when trivial to add.
- **Mobile**: single column — list **or** thread with back navigation; reuse same components.

## Route map

| Route | Description |
| --- | --- |
| `/login` | Username + password |
| `/register` | Username + password + confirm |
| `/` | Inbox: rooms sorted by latest activity |
| `/c/[roomId]` | Conversation view |

Unauthenticated users hitting `/` or `/c/*` redirect to `/login`.

## Auth and tokens

Align with [security.md](security.md):

- **Access JWT**: 15 minutes; held in **memory** (React context or module singleton), never `localStorage`.
- **Refresh JWT**: **`httpOnly` `Secure` `SameSite=Lax` cookie** set by a Next.js Route Handler that proxies the API. The browser does not call the refresh URL itself ([ADR 0004](adr/0004-browser-token-storage.md)).

`lib/api/client.ts` attaches `Authorization: Bearer <access>` on REST calls.

On `401`, attempt one refresh then retry; on failure, clear session and redirect to login.

## API client pattern

```typescript
// lib/api/client.ts — conceptual
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
      ...init?.headers,
    },
  });
  if (!res.ok) throw await toApiError(res);
  return res.json() as Promise<T>;
}
```

Feature modules: `auth.ts`, `rooms.ts`, `messages.ts`.

## WebSocket client pattern

- One shared connection per tab from `lib/ws/client.ts`.
- After `open`, send `auth` with current access token.
- Queue outbound `message.send` while connecting; flush after `auth.ok`.
- On token refresh, send new `auth` or reconnect per server contract.
- Map incoming events to TanStack Query cache updates (`queryClient.setQueryData`) for instant UI.

## Component guidelines

- **`components/ui/`**: only shadcn-generated primitives; do not add business logic.
- **`components/chat/`**: product behavior. Session and socket state live in `lib/` stores and small hooks.
- **`lib/api/`**: REST helpers and generic error parsing.
- **`lib/ws/`**: one multiplexed socket per tab, auth frame, ping, reconnect, and send acks.
- Prefer **server components** for static shells; mark interactive chat panes `"use client"`.
- Next.js sends CSP, frame denial, and related browser headers from `next.config.ts`.

## Dependency policy (privacy)

Do not add:

- Analytics (GA, Posthog, etc.) without ADR
- Social login SDKs
- Remote font tracking beyond self-hosted or `next/font`

## App location

The app is `client/` at the repo root. Recreate it only if that tree is missing:

```bash
npx create-next-app@latest client --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
cd client
npx shadcn@latest init
```

Add: `@tanstack/react-query`, `react-hook-form`, `zod`, `lucide-react`, `next-themes` (optional).

## Quality gates

| Script | Purpose |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run build` | Typecheck + production build |
| `npm run test` | Add Vitest + Testing Library when flows exist |