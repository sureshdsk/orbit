import type {
  Attendee,
  CreateRoomBody,
  CreateRoomResult,
  JoinRoomBody,
  JoinRoomResult,
  RoomConfig,
} from "../shared/schema";

/** Thin typed wrappers over the Worker's `/api` surface. */

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function createRoom(body: CreateRoomBody): Promise<CreateRoomResult> {
  return api("/api/rooms", { method: "POST", body: JSON.stringify(body) });
}

export function getRoom(id: string): Promise<RoomConfig> {
  return api(`/api/rooms/${encodeURIComponent(id)}`);
}

export function joinRoom(
  id: string,
  body: JoinRoomBody,
): Promise<JoinRoomResult> {
  return api(`/api/rooms/${encodeURIComponent(id)}/join`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getRoster(id: string, attendeeId: string): Promise<Attendee[]> {
  const q = new URLSearchParams({ attendeeId });
  return api(`/api/rooms/${encodeURIComponent(id)}/roster?${q}`);
}

/** WebSocket URL for a room's live presence channel. */
export function roomSocketUrl(id: string): string {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${location.host}/api/rooms/${encodeURIComponent(id)}/ws`;
}
