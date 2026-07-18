import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Attendee, EmoteType } from "../../shared/schema";
import { PetSprite } from "./sprite/PetSprite";

/** Frame interval in ms — matches vscode-pets' 8fps sprite cadence. */
const FRAME_MS = 125;

interface SpriteRoomProps {
  roomTitle: string;
  roster: Attendee[];
  presentIds: string[];
  emotes: Map<string, { emote: EmoteType; nonce: number }>;
  matches: Set<string>;
  selected: string | null;
  selfId: string;
  onSelect: (id: string) => void;
}

/** Drive a shared frame counter that ticks every pet's state machine at once. */
function useFrameTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), FRAME_MS);
    return () => clearInterval(timer);
  }, []);
  return tick;
}

/** Track the floor's px size so normalised pet positions can be projected. */
function useElementSize(
  ref: React.RefObject<HTMLDivElement | null>,
): { w: number; h: number } {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/**
 * Back-wall scenery: a neon nightclub wall. A faint perspective grid and a
 * radial bloom sit behind the room name rendered as a glowing neon sign with a
 * pulsing underline, flanked by two vertical neon tubes for club energy.
 */
function WallDecor({ roomTitle }: { roomTitle: string }) {
  return (
    <div className="room-wall" aria-hidden="true">
      <div className="room-neon-grid" />
      <div className="room-neon-glow" />
      <div className="room-scanline" />
      <span className="room-neon-tube room-neon-tube--l" />
      <span className="room-neon-tube room-neon-tube--r" />
      <div className="room-neon">
        <span className="room-neon__sign">{roomTitle}</span>
        <span className="room-neon__rule" />
      </div>
    </div>
  );
}

/** A planter bed of pixel greenery with glowing buds at the centre of the floor. */
function Garden() {
  return (
    <div className="room-garden">
      <span className="room-garden__box" />
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className="room-plant" />
      ))}
    </div>
  );
}

/** Foreground props framing the playable floor without blocking pet clicks. */
function FloorDecor() {
  return (
    <div className="room-floor-decor" aria-hidden="true">
      <Garden />
      <span className="room-stool room-stool--left" />
      <span className="room-stool room-stool--right" />
      <span className="room-crate">
        <span />
        <span />
        <span />
      </span>
      <span className="room-lamp">
        <span className="room-lamp__shade" />
        <span className="room-lamp__pole" />
        <span className="room-lamp__base" />
      </span>
    </div>
  );
}

/**
 * A pet room drawn as a perspective floor you look into: a decorated back wall
 * meets a wood floor across which present attendees roam in 2-D as emoji
 * sprites driven by an autonomous behaviour state machine (see `petState`). A
 * single frame ticker advances every pet in step; clicking empty floor clears
 * the selection.
 */
export function SpriteRoom({
  roomTitle,
  roster,
  presentIds,
  emotes,
  matches,
  selected,
  selfId,
  onSelect,
}: SpriteRoomProps) {
  const floor = useRef<HTMLDivElement>(null);
  const tick = useFrameTick();
  const { w, h } = useElementSize(floor);

  const present = new Set(presentIds);
  const pets = roster.filter((a) => present.has(a.id));

  return (
    <div className="sprite-room" onClick={() => onSelect("")}>
      <div className="sprite-room__crt" aria-hidden="true" />
      <WallDecor roomTitle={roomTitle} />
      <div className="sprite-room__floor" ref={floor}>
        <div className="room-floor__surface" />
        <div className="room-floor__grid" aria-hidden="true" />
        <FloorDecor />
        {w > 0 &&
          h > 0 &&
          pets.map((a) => (
            <PetSprite
              key={a.id}
              attendee={a}
              tick={tick}
              floorW={w}
              floorH={h}
              dimmed={!matches.has(a.id)}
              selected={a.id === selected}
              isSelf={a.id === selfId}
              emote={emotes.get(a.id)}
              onSelect={() => onSelect(a.id)}
            />
          ))}
      </div>
    </div>
  );
}
