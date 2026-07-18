import { RoomDO } from "./RoomDO";
import { allocateRoomCode } from "./roomCode";
import { validateCreateRoom, validateJoinRoom } from "../shared/validate";
import type { CreateRoomBody, JoinRoomBody } from "../shared/schema";

export { RoomDO };

/**
 * Thin HTTP/WebSocket router. Static assets are served by the platform; this
 * Worker only handles `/api/*`. Each room maps to one RoomDO addressed by its
 * id via `getByName`, so routing is deterministic and needs no external index.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }
    try {
      return await route(request, env, url);
    } catch (err) {
      const message = err instanceof Error ? err.message : "error";
      return json({ error: message }, 400);
    }
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env, url: URL): Promise<Response> {
  const parts = url.pathname.split("/").filter(Boolean); // ["api", "rooms", ...]

  if (parts[1] === "rooms" && parts.length === 2 && request.method === "POST") {
    const blocked = requireSameOrigin(request, url);
    if (blocked) return blocked;
    return createRoom(request, env);
  }

  const roomId = parts[2];
  if (parts[1] === "rooms" && roomId) {
    const stub = env.ROOM.getByName(roomId);
    const sub = parts[3];
    if (!sub && request.method === "GET") return getRoom(stub, roomId);
    if (sub === "join" && request.method === "POST") {
      const blocked = requireSameOrigin(request, url);
      if (blocked) return blocked;
      return joinRoom(request, stub);
    }
    if (sub === "roster" && request.method === "GET") {
      return getRoster(env, stub, url);
    }
    if (sub === "ws") {
      const blocked = requireSameOrigin(request, url);
      if (blocked) return blocked;
      return stub.fetch(request);
    }
  }

  return json({ error: "not found" }, 404);
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  const body = await request.json().catch(() => null);
  const err = validateCreateRoom(body);
  if (err) return json({ error: err }, 400);
  const creatorToken = crypto.randomUUID();
  // 6-digit codes give a 1M space; retry on the DO's atomic collision guard
  // instead of maintaining a global registry of taken codes.
  const id = await allocateRoomCode((code) =>
    env.ROOM.getByName(code).createRoom(code, creatorToken, body as CreateRoomBody),
  );
  if (!id) return json({ error: "could not allocate room code" }, 503);
  return json({ id, creatorToken });
}

async function getRoom(
  stub: DurableObjectStub<RoomDO>,
  roomId: string,
): Promise<Response> {
  const config = await stub.getConfig();
  if (!config) return json({ error: `room ${roomId} not found` }, 404);
  return json(config);
}

async function joinRoom(
  request: Request,
  stub: DurableObjectStub<RoomDO>,
): Promise<Response> {
  const body = await request.json().catch(() => null);
  const err = validateJoinRoom(body);
  if (err) return json({ error: err }, 400);
  const attendeeId = await stub.join(body as JoinRoomBody);
  return json({ attendeeId });
}

async function getRoster(
  env: Env,
  stub: DurableObjectStub<RoomDO>,
  url: URL,
): Promise<Response> {
  const attendeeId = url.searchParams.get("attendeeId");
  if (!attendeeId) return json({ error: "attendeeId required" }, 401);

  // Throttle bulk profile reads per attendee to blunt scraping (open profiles).
  const { success } = await env.ROSTER_LIMITER.limit({ key: attendeeId });
  if (!success) return json({ error: "rate limited" }, 429);

  const roster = await stub.getRoster(attendeeId);
  return json(roster);
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/**
 * Reject browser-mediated cross-site POSTs and WebSocket handshakes (CSRF
 * guard). Passes when no browser hint is present (curl, server-to-server).
 * Both headers are checked for defense in depth:
 *   - `Origin` must match the request origin when present.
 *   - `Sec-Fetch-Site` must be `same-origin` or `none` when present.
 */
function requireSameOrigin(request: Request, url: URL): Response | null {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== url.origin) {
    return json({ error: "cross-origin request denied" }, 403);
  }
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin" && site !== "none") {
    return json({ error: "cross-site request denied" }, 403);
  }
  return null;
}
