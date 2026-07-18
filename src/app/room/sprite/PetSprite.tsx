import { useEffect, useMemo, useState } from "react";
import type { Attendee, EmoteType, PetSpecies } from "../../../shared/schema";
import { playPetSelectSound } from "../sfx";
import { energyOf, initialBehavior, poseOf, step, type PetBehavior } from "./petState";

/** Rendered sprite footprint in px at the front of the room (before scaling). */
export const SPRITE_SIZE = 46;

/** Floor back edge width as a fraction of the front edge (perspective depth). */
const BACK_WIDTH = 0.44;
const FAR_SCALE = 0.5;
const NEAR_SCALE = 1.12;

const EMOJI: Record<PetSpecies, string> = {
  cat: "🐱",
  dog: "🐶",
  fox: "🦊",
  rabbit: "🐰",
  panda: "🐼",
  frog: "🐸",
  owl: "🦉",
  penguin: "🐧",
};

const EMOTE_ICON: Record<EmoteType, string> = {
  wave: "👋",
  heart: "❤️",
  spark: "✨",
  zzz: "💤",
};

/** Where a pet sits on screen: a floor point, a depth scale, and a paint order. */
export interface FloorPoint {
  left: number;
  top: number;
  scale: number;
  z: number;
}

/**
 * Project a normalised floor position onto the perspective floor: points near
 * the back (`y`→0) sit higher, narrower, and smaller; points near the front
 * (`y`→1) fill the full width and render larger and in front.
 */
export function projectFloor(x: number, y: number, w: number, h: number): FloorPoint {
  const widthAt = w * (BACK_WIDTH + (1 - BACK_WIDTH) * y);
  return {
    left: (w - widthAt) / 2 + x * widthAt,
    top: y * h,
    scale: FAR_SCALE + (NEAR_SCALE - FAR_SCALE) * y,
    z: Math.round(y * 1000),
  };
}

interface PetSpriteProps {
  attendee: Attendee;
  /** Monotonic frame counter from the stage; every bump advances the machine. */
  tick: number;
  /** Floor width/height in px, used to project normalised positions. */
  floorW: number;
  floorH: number;
  dimmed: boolean;
  selected: boolean;
  isSelf: boolean;
  emote?: { emote: EmoteType; nonce: number };
  onSelect: () => void;
}

/**
 * One roaming pet on the room floor: an emoji sprite that wanders in 2-D under
 * an autonomous behaviour state machine, faces its travel direction, scales
 * with depth, and shows a name tag, emote bubble, and a colour-tinted shadow.
 */
export function PetSprite({
  attendee,
  tick,
  floorW,
  floorH,
  dimmed,
  selected,
  isSelf,
  emote,
  onSelect,
}: PetSpriteProps) {
  // Per-pet gait + animation offset so the crowd differs.
  const speed = useMemo(() => 0.8 + Math.random() * 0.7, []);
  const delay = useMemo(() => -Math.random() * 1000, []);
  const [behavior, setBehavior] = useState<PetBehavior>(() => initialBehavior(Math.random));

  useEffect(() => {
    setBehavior((prev) => step(prev, speed, Math.random));
  }, [tick, speed]);

  const p = projectFloor(behavior.x, behavior.y, floorW, floorH);
  const pose = poseOf(behavior.state);
  const energy = energyOf(behavior.state);
  const moving = pose === "walk" || pose === "run";
  const cls = `sprite${dimmed ? " sprite--dim" : ""}${selected ? " sprite--selected" : ""}${isSelf ? " sprite--self" : ""}`;

  return (
    <button
      type="button"
      className={cls}
      style={{ left: `${p.left}px`, top: `${p.top}px`, zIndex: p.z }}
      onClick={(e) => {
        e.stopPropagation();
        playPetSelectSound(attendee.avatar.species);
        onSelect();
      }}
      aria-label={`Select ${attendee.displayName}`}
    >
      <span className="sprite__scale" style={{ transform: `scale(${p.scale})` }}>
        <span className="sprite__aura" style={{ borderColor: attendee.avatar.color }} />
        <span className="sprite__tag">
          {isSelf && <span className="sprite__you">You</span>}
          {emote && (
            <span className="sprite__emote" key={emote.nonce}>
              {EMOTE_ICON[emote.emote]}
            </span>
          )}
          <span className="sprite__name">{attendee.displayName}</span>
        </span>
        <span className="sprite__pet" data-facing={behavior.facing}>
          {moving && <span className="sprite__dust" />}
          <span
            className="sprite__glyph"
            data-pose={pose}
            style={{ animationDelay: `${delay}ms` }}
          >
            {EMOJI[attendee.avatar.species]}
          </span>
          <span className="sprite__sparkle sprite__sparkle--a" />
          <span className="sprite__sparkle sprite__sparkle--b" />
        </span>
        <span className="sprite__shadow" style={{ background: attendee.avatar.color }} />
        <span className="sprite__energy" aria-hidden="true">
          <span
            className="sprite__energy-fill"
            style={{ width: `${Math.round(energy * 100)}%`, background: attendee.avatar.color }}
          />
        </span>
      </span>
    </button>
  );
}
