import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Attendee,
  EmoteType,
  Presence,
  ServerMessage,
} from "../../shared/schema";
import { roomSocketUrl } from "../api";

export interface Point {
  /** Normalised floor coordinates in [0,1]; mapped to the room floor's x/y. */
  x: number;
  y: number;
}

interface PresenceApi {
  /** Attendee ids currently in the room (drives which pets are rendered). */
  presentIds: string[];
  /** Latest wander target for a pet; the pet eases toward it each frame. */
  getTarget: (id: string) => Point | undefined;
  /** Latest emote per attendee, with a nonce so repeats re-trigger animation. */
  emotes: Map<string, { emote: EmoteType; nonce: number }>;
  /** Play an emote for the local user (broadcast in live mode). */
  sendEmote: (emote: EmoteType) => void;
}

/**
 * Tracks who is in the room and where each pet is headed. In dev mode every pet
 * wanders locally so a single tab looks populated; in live mode presence
 * arrives over the room WebSocket and only the local user's pet is auto-wandered
 * and broadcast. Targets live in a ref (read per animation frame without
 * re-rendering); membership is React state so the pet list updates on join/leave.
 */
export function usePresence(
  roomId: string,
  attendeeId: string,
  attendees: Attendee[],
  devMode: boolean,
  onUnknownJoiner?: () => void,
): PresenceApi {
  const targets = useRef(new Map<string, Point>());
  const [presentIds, setPresentIds] = useState<string[]>([]);
  const [emotes, setEmotes] = useState(
    new Map<string, { emote: EmoteType; nonce: number }>(),
  );
  const socket = useRef<WebSocket | null>(null);
  const nonce = useRef(0);

  // Refs over inputs read inside the WS effect, so a changing roster or
  // callback does not tear down and reopen the socket. The known-id set
  // drives the "someone joined whom we don't have a profile for" refetch.
  const knownIdsRef = useRef(new Set<string>());
  knownIdsRef.current = new Set(attendees.map((a) => a.id));
  const onUnknownJoinerRef = useRef(onUnknownJoiner);
  onUnknownJoinerRef.current = onUnknownJoiner;

  const getTarget = useCallback((id: string) => targets.current.get(id), []);

  const addPresent = useCallback((id: string, p: Point) => {
    targets.current.set(id, p);
    setPresentIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const removePresent = useCallback((id: string) => {
    targets.current.delete(id);
    setPresentIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const flagEmote = useCallback((id: string, emote: EmoteType) => {
    setEmotes((m) => new Map(m).set(id, { emote, nonce: ++nonce.current }));
  }, []);

  // Dev mode: seed all roster ids as present, then retarget them to wander.
  const ids = attendees.map((a) => a.id).join(",");
  useEffect(() => {
    if (!devMode) return;
    for (const a of attendees) {
      if (!targets.current.has(a.id)) targets.current.set(a.id, randomPoint());
    }
    setPresentIds(attendees.map((a) => a.id));
    const timer = setInterval(() => {
      for (const id of targets.current.keys()) {
        if (Math.random() < 0.6) targets.current.set(id, randomPoint());
      }
    }, 2200);
    return () => clearInterval(timer);
  }, [devMode, ids]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live mode: connect the WebSocket, wander + broadcast the local pet.
  useEffect(() => {
    if (devMode) return;
    const ws = new WebSocket(roomSocketUrl(roomId));
    socket.current = ws;
    ws.onopen = () => {
      addPresent(attendeeId, { x: 0.5, y: 0.5 });
      ws.send(JSON.stringify({ type: "hello", attendeeId }));
    };
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data) as ServerMessage;
      if (hasUnknownJoiner(msg, knownIdsRef.current)) {
        onUnknownJoinerRef.current?.();
      }
      applyServerMessage(msg, { addPresent, removePresent, flagEmote, setPresentIds });
    };
    const wander = setInterval(() => {
      const p = randomPoint();
      addPresent(attendeeId, p);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "move", x: p.x, y: p.y, state: "walking" }));
      }
    }, 2500);
    return () => {
      clearInterval(wander);
      ws.close();
      socket.current = null;
      setPresentIds([]);
    };
  }, [devMode, roomId, attendeeId, addPresent, removePresent, flagEmote]);

  const sendEmote = (emote: EmoteType) => {
    flagEmote(attendeeId, emote);
    const ws = socket.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "emote", emote }));
    }
  };

  return { presentIds, getTarget, emotes, sendEmote };
}

interface Handlers {
  addPresent: (id: string, p: Point) => void;
  removePresent: (id: string) => void;
  flagEmote: (id: string, emote: EmoteType) => void;
  setPresentIds: (ids: string[]) => void;
}

/** Fold one server presence message into the shared target/membership state. */
function applyServerMessage(msg: ServerMessage, h: Handlers): void {
  if (msg.type === "snapshot") {
    h.setPresentIds(msg.presence.map((p) => p.attendeeId));
    for (const p of msg.presence) h.addPresent(p.attendeeId, point(p));
  } else if (msg.type === "joined" || msg.type === "moved") {
    h.addPresent(msg.presence.attendeeId, point(msg.presence));
  } else if (msg.type === "left") {
    h.removePresent(msg.attendeeId);
  } else if (msg.type === "emoted") {
    h.flagEmote(msg.attendeeId, msg.emote);
  }
}

/**
 * True if the message introduces presence for an attendee we don't have a
 * roster profile for yet — used to trigger a roster refetch so the directory
 * and "X joined" count stay in sync as new people arrive.
 */
function hasUnknownJoiner(
  msg: ServerMessage,
  knownIds: Set<string>,
): boolean {
  if (msg.type === "joined") {
    return !knownIds.has(msg.presence.attendeeId);
  }
  if (msg.type === "snapshot") {
    return msg.presence.some((p) => !knownIds.has(p.attendeeId));
  }
  return false;
}

function point(p: Presence): Point {
  return { x: p.x, y: p.y };
}

function randomPoint(): Point {
  return { x: 0.12 + Math.random() * 0.76, y: 0.12 + Math.random() * 0.76 };
}
