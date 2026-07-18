import { useEffect, useState } from "react";

/** Remember which attendee this browser is, per room (so refresh keeps you in). */
export function loadAttendeeId(roomId: string): string | null {
  return localStorage.getItem(`orbit:attendee:${roomId}`);
}

export function saveAttendeeId(roomId: string, attendeeId: string): void {
  localStorage.setItem(`orbit:attendee:${roomId}`, attendeeId);
}

/**
 * Dev bot mode populates the room with fake attendees so a single tab looks
 * alive during local development. It is OFF in production builds (where the
 * live WebSocket is the whole point) and stays on in `vite dev` unless the
 * URL carries `?live=1` as an escape hatch to exercise live mode locally.
 */
export function isDevBotMode(): boolean {
  if (import.meta.env.PROD) return false;
  return new URLSearchParams(location.search).get("live") !== "1";
}

/** Minimal hash-based route: "#/room/abc" -> ["room", "abc"]. */
export function useRoute(): string[] {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return hash.replace(/^#\/?/, "").split("/").filter(Boolean);
}

export function navigate(path: string): void {
  location.hash = path;
}
