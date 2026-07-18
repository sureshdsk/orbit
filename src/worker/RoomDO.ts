import { DurableObject } from "cloudflare:workers";
import type {
  Attendee,
  ClientMessage,
  CreateRoomBody,
  JoinField,
  JoinRoomBody,
  Presence,
  RoomConfig,
  ServerMessage,
} from "../shared/schema";

/**
 * One RoomDO instance == one networking room.
 *
 * Durable data (room config, join schema, attendee profiles) lives in the DO's
 * SQLite storage. Live presence (positions, who's online) is transient and is
 * kept on each WebSocket's hibernation attachment so it survives eviction
 * without a separate in-memory cache.
 */
export class RoomDO extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room (
          id           TEXT PRIMARY KEY,
          creatorToken TEXT NOT NULL,
          title        TEXT NOT NULL,
          purpose      TEXT NOT NULL,
          joinSchema   TEXT NOT NULL,
          createdAt    INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS attendees (
          id          TEXT PRIMARY KEY,
          displayName TEXT NOT NULL,
          avatar      TEXT NOT NULL,
          answers     TEXT NOT NULL,
          joinedAt    INTEGER NOT NULL
        );
      `);
    });
  }

  /**
   * Persist a new room's config. The room id is the DO name chosen by the
   * Worker; returns false if this DO already holds a room (idempotency guard).
   */
  createRoom(id: string, creatorToken: string, body: CreateRoomBody): boolean {
    const existing = this.ctx.storage.sql
      .exec("SELECT id FROM room LIMIT 1")
      .toArray();
    if (existing.length > 0) return false;

    this.ctx.storage.sql.exec(
      "INSERT INTO room (id, creatorToken, title, purpose, joinSchema, createdAt) VALUES (?, ?, ?, ?, ?, ?)",
      id,
      creatorToken,
      body.title,
      body.purpose,
      JSON.stringify(body.joinSchema),
      Date.now(),
    );
    return true;
  }

  /** Public room configuration, or null if this room does not exist yet. */
  getConfig(): RoomConfig | null {
    const rows = this.ctx.storage.sql
      .exec<{
        id: string;
        title: string;
        purpose: string;
        joinSchema: string;
        createdAt: number;
      }>("SELECT id, title, purpose, joinSchema, createdAt FROM room LIMIT 1")
      .toArray();
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      purpose: row.purpose,
      joinSchema: JSON.parse(row.joinSchema) as JoinField[],
      createdAt: row.createdAt,
    };
  }

  /**
   * Register an attendee after validating their answers against the room's
   * schema. Only keys declared in the schema are stored, so a malicious client
   * cannot inject arbitrary properties. Returns the new attendee id.
   */
  join(body: JoinRoomBody): string {
    const config = this.getConfig();
    if (!config) throw new Error("room not found");

    const answers = sanitizeAnswers(config.joinSchema, body.answers);
    const id = crypto.randomUUID();
    this.ctx.storage.sql.exec(
      "INSERT INTO attendees (id, displayName, avatar, answers, joinedAt) VALUES (?, ?, ?, ?, ?)",
      id,
      body.displayName.slice(0, 80),
      JSON.stringify(body.avatar),
      JSON.stringify(answers),
      Date.now(),
    );
    return id;
  }

  /**
   * The full roster. Requires a valid attendeeId (room membership) so profiles
   * — which include open contact fields — cannot be bulk-read anonymously.
   */
  getRoster(attendeeId: string): Attendee[] {
    if (!this.isMember(attendeeId)) throw new Error("not a member");
    return this.ctx.storage.sql
      .exec<{
        id: string;
        displayName: string;
        avatar: string;
        answers: string;
        joinedAt: number;
      }>("SELECT id, displayName, avatar, answers, joinedAt FROM attendees")
      .toArray()
      .map((r) => ({
        id: r.id,
        displayName: r.displayName,
        avatar: JSON.parse(r.avatar),
        answers: JSON.parse(r.answers),
        joinedAt: r.joinedAt,
      }));
  }

  private isMember(attendeeId: string): boolean {
    return (
      this.ctx.storage.sql
        .exec("SELECT id FROM attendees WHERE id = ?", attendeeId)
        .toArray().length > 0
    );
  }

  // -------------------------------------------------------------------------
  // WebSocket presence (hibernatable). The Worker forwards the upgrade here.
  // -------------------------------------------------------------------------

  override async fetch(_request: Request): Promise<Response> {
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  override async webSocketMessage(
    ws: WebSocket,
    raw: string | ArrayBuffer,
  ): Promise<void> {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw as string) as ClientMessage;
    } catch {
      return; // ignore malformed frames
    }
    this.handleClientMessage(ws, msg);
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    const p = ws.deserializeAttachment() as Presence | null;
    if (p) this.broadcast({ type: "left", attendeeId: p.attendeeId }, ws);
  }

  private handleClientMessage(ws: WebSocket, msg: ClientMessage): void {
    if (msg.type === "hello") {
      if (!this.isMember(msg.attendeeId)) {
        ws.close(1008, "unknown attendee");
        return;
      }
      const presence: Presence = {
        attendeeId: msg.attendeeId,
        x: 0.5,
        y: 0.5,
        state: "idle",
      };
      ws.serializeAttachment(presence);
      ws.send(this.encode({ type: "snapshot", presence: this.presenceList() }));
      this.broadcast({ type: "joined", presence }, ws);
      return;
    }

    const current = ws.deserializeAttachment() as Presence | null;
    if (!current) return; // client must say hello first

    if (msg.type === "move") {
      const next: Presence = {
        ...current,
        x: clamp01(msg.x),
        y: clamp01(msg.y),
        state: msg.state,
      };
      ws.serializeAttachment(next);
      this.broadcast({ type: "moved", presence: next }, ws);
    } else if (msg.type === "emote") {
      this.broadcast(
        { type: "emoted", attendeeId: current.attendeeId, emote: msg.emote },
        ws,
      );
    }
  }

  /** Presence for every currently-connected socket (hibernation-safe). */
  private presenceList(): Presence[] {
    return this.ctx
      .getWebSockets()
      .map((s) => s.deserializeAttachment() as Presence | null)
      .filter((p): p is Presence => p !== null);
  }

  private broadcast(msg: ServerMessage, except?: WebSocket): void {
    const payload = this.encode(msg);
    for (const s of this.ctx.getWebSockets()) {
      if (s !== except) s.send(payload);
    }
  }

  private encode(msg: ServerMessage): string {
    return JSON.stringify(msg);
  }
}

/** Keep only schema-declared keys and coerce values to the field's type. */
function sanitizeAnswers(
  schema: JoinField[],
  raw: Record<string, unknown>,
): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const field of schema) {
    const value = raw[field.key];
    if (field.type === "multiselect") {
      out[field.key] = Array.isArray(value)
        ? value.map((v) => String(v)).slice(0, 20)
        : [];
    } else if (value != null) {
      out[field.key] = String(value).slice(0, 500);
    }
  }
  return out;
}

function clamp01(n: number): number {
  if (typeof n !== "number" || Number.isNaN(n)) return 0.5;
  return Math.min(1, Math.max(0, n));
}
