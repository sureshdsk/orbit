# 🪐 Orbit — find your people

Orbit is a small, serverless take on the "drop-in networking room." A host creates
a room, gets a 6-digit code, and shares it. Attendees join as pixel **pet avatars**
that wander a retro tavern, emote at each other, and filter the roster to find the
people they actually want to talk to. .

Built on **Cloudflare Workers + Durable Objects** (SQLite-backed), with a **React 19 +
Vite** SPA served by Workers Assets, and **hibernatable WebSockets** for live presence.

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        Browser (client)                       │
│        React 19 SPA  ·  hash router  ·  src/app/             │
│         home        ·  #/create       ·  #/room/:id           │
└──────────────────────────┬───────────────────────────────────┘
                           │
            HTTPS  +  same-origin guard (Origin, Sec-Fetch-Site)
                           │
┌──────────────────────────▼───────────────────────────────────┐
│                  Cloudflare Worker (edge)                     │
│                     src/worker/index.ts                       │
│                                                               │
│   GET  /*                  ─►  ASSETS (Workers Assets / SPA)  │
│   POST /api/rooms          ─►  allocateRoomCode()             │
│   GET  /api/rooms/:id      ─►  DO.getConfig()                 │
│   POST /api/rooms/:id/join ─►  DO.join()                      │
│   GET  /api/rooms/:id/roster ►  ROSTER_LIMITER ─► DO.getRoster()
│   GET  /api/rooms/:id/ws   ─►  DO.fetch()  (WebSocket upgrade)│
└──────────────────────────┬───────────────────────────────────┘
                           │  env.ROOM.getByName(<6-digit code>)
                           │
┌──────────────────────────▼───────────────────────────────────┐
│           RoomDO  ·  Durable Object  (one per room)           │
│                    src/worker/RoomDO.ts                       │
│                                                               │
│   ┌────────────────────────┐    ┌──────────────────────────┐  │
│   │   SQLite (durable)     │    │  Hibernatable WebSockets │  │
│   │     • room             │    │       (transient)        │  │
│   │     • attendees        │    │   • presence attachment  │  │
│   │                        │    │   • snapshot / joined /  │  │
│   │   getConfig()          │    │     moved / left /       │  │
│   │   join()               │    │     emoted               │  │
│   │   getRoster()          │    │                          │  │
│   └────────────────────────┘    └──────────────────────────┘  │
└───────────────────────────────────────────────────────────────┘
```

## Repository layout

```
index.html ──► src/app/          React SPA (hash router: home / create / room/:id)
                  ├─ pages/      CreateRoom · JoinRoom · Room
                  └─ room/       SpriteRoom · presence · filter · roster · sfx · bots

src/shared/    schema.ts + validate.ts — contract shared by Worker and SPA

src/worker/    index.ts   HTTP/WS router (/api/*) + same-origin CSRF guard
               RoomDO.ts  one Durable Object per room (SQLite + hibernation WS)
               roomCode.ts 6-digit code allocation with DO-backed collision guard
```

- **One `RoomDO` instance per room**, addressed by its 6-digit code via
  `env.ROOM.getByName(code)`. Routing is deterministic — no global code registry.
- **Durable data** (room config, join schema, attendee profiles) lives in the DO's
  SQLite storage. **Live presence** (positions, who's online) is transient, kept on
  each WebSocket's hibernation attachment so it survives eviction without an
  in-memory cache.
- **Profiles are gated behind room membership**: roster reads require a valid
  `attendeeId` and are rate-limited per attendee (`ROSTER_LIMITER`) to blunt scraping.
- **Same-origin guard** on every mutating POST and WebSocket handshake (checks both
  `Origin` and `Sec-Fetch-Site` for defense in depth).

## Develop

Requirements: Node 20+ and npm.

```bash
npm install
npm run dev        # Vite dev server with Worker + DO running inside it
```

The `@cloudflare/vite-plugin` reads `wrangler.jsonc` and runs the Worker and
`RoomDO` in Vite's dev server, with the SPA bundled as static assets.

## Scripts

| Script             | Description                                                      |
| ------------------ | ---------------------------------------------------------------- |
| `npm run dev`      | Vite dev server (Worker + DO + SPA)                              |
| `npm run build`    | `tsc -b` then `vite build`                                       |
| `npm run preview`  | Preview the production build locally                             |
| `npm run deploy`   | `npm run build` then `wrangler deploy`                           |
| `npm run typecheck`| `tsc -b --noEmit`                                                |
| `npm test`         | `vitest run` inside workerd (real DO SQLite)                     |
| `npm run cf-typegen` | Regenerate `worker-configuration.d.ts` from `wrangler.jsonc`   |

## Test

Tests run inside workerd via `@cloudflare/vitest-pool-workers`, so Durable Object
SQLite behaves like production. The DO is wired explicitly (not via `configPath`) to
skip the Vite-managed `assets` binding, which has no static directory during tests.

```bash
npm test
```

Coverage spans the DO (`RoomDO` lifecycle, roster gating, presence protocol), room
code allocation, request validation, origin/CSRF guards, profile filtering, and pet
state. The `ref/` directory (third-party reference code) is excluded.

## Deploy

```bash
npm run deploy
```

`wrangler.jsonc` declares the `ROOM` Durable Object binding and the `v1` SQLite
migration. First deploy runs the migration; subsequent deploys are rolling.
