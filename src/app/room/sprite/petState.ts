/**
 * Pure behaviour state machine for a pet roaming a 2-D room floor, adapted from
 * the vscode-pets sequence-tree model.
 *
 * Each pet autonomously walks a graph of behaviour states (idle / stand /
 * sleep / walk / run). A moving state picks a random point on the floor and
 * heads for it; a static state simply holds for a number of frames. When the
 * current state finishes, the next one is drawn at random from the state's
 * `SEQUENCE` edges — so a crowd of pets never moves in lockstep.
 *
 * Positions are normalised floor coordinates in [0,1] for both axes (`x` across
 * the room, `y` from the back wall to the front); the view layer projects them
 * onto the perspective floor. The module is deterministic given its `rng`, so
 * the transition logic can be unit-tested without a DOM or a clock.
 */

/** A behaviour the pet can be in; also names its visual pose. */
export type BehaviorState = "idle" | "stand" | "sleep" | "walk" | "run";

/** The visual pose a state renders as (drives the sprite's CSS animation). */
export type Pose = "idle" | "stand" | "lie" | "walk" | "run";

/** Which way the sprite faces; set from travel direction while moving. */
export type Facing = "left" | "right";

/** Static visual + motion facts about one behaviour state. */
interface StateSpec {
  pose: Pose;
  /** Frames a static state is held before it may complete (moving: unused). */
  hold: number;
  /** Normalised distance covered per unit speed each frame; 0 marks static. */
  speed: number;
}

const SPEC: Record<BehaviorState, StateSpec> = {
  idle: { pose: "idle", hold: 48, speed: 0 },
  stand: { pose: "stand", hold: 30, speed: 0 },
  sleep: { pose: "lie", hold: 96, speed: 0 },
  walk: { pose: "walk", hold: 0, speed: 0.007 },
  run: { pose: "run", hold: 0, speed: 0.014 },
};

const SEQUENCE: Record<BehaviorState, BehaviorState[]> = {
  idle: ["walk", "walk", "run", "sleep", "stand"],
  stand: ["walk", "idle", "run"],
  sleep: ["idle", "stand", "walk"],
  walk: ["idle", "walk", "sleep", "run", "stand"],
  run: ["idle", "walk", "run"],
};

/** Keep pets a little off the exact walls so they read as inside the room. */
const MARGIN = 0.06;

/** Mutable per-pet position within the behaviour machine. */
export interface PetBehavior {
  state: BehaviorState;
  /** Current normalised floor position. */
  x: number;
  y: number;
  /** Wander target the pet is walking toward (equals position when static). */
  tx: number;
  ty: number;
  /** Frames elapsed within the current state (static states end on this). */
  frames: number;
  facing: Facing;
}

/** The pose a state renders as. */
export function poseOf(state: BehaviorState): Pose {
  return SPEC[state].pose;
}

/** How energetic each behaviour reads as, on a 0..1 scale. */
const ENERGY: Record<BehaviorState, number> = {
  run: 1,
  walk: 0.78,
  stand: 0.5,
  idle: 0.4,
  sleep: 0.14,
};

/**
 * The pet's energy for a behaviour state, in [0,1]: full while running, high
 * while walking, and draining down toward empty while it stands, idles, or
 * sleeps. Purely a function of the current state, so the view can show a bar
 * without any extra data or protocol.
 */
export function energyOf(state: BehaviorState): number {
  return ENERGY[state];
}

function randCoord(rng: () => number): number {
  return MARGIN + rng() * (1 - 2 * MARGIN);
}

function chooseNext(state: BehaviorState, rng: () => number): BehaviorState {
  const opts = SEQUENCE[state];
  return opts[Math.floor(rng() * opts.length)];
}

/** Begin a new state, seeding a fresh wander target for moving states. */
function enter(state: BehaviorState, b: PetBehavior, rng: () => number): PetBehavior {
  const moving = SPEC[state].speed > 0;
  return {
    state,
    x: b.x,
    y: b.y,
    tx: moving ? randCoord(rng) : b.x,
    ty: moving ? randCoord(rng) : b.y,
    frames: 0,
    facing: b.facing,
  };
}

/** A fresh pet idling at a random spot on the floor. */
export function initialBehavior(rng: () => number): PetBehavior {
  const x = randCoord(rng);
  const y = randCoord(rng);
  return { state: "idle", x, y, tx: x, ty: y, frames: 0, facing: "right" };
}

function stepMoving(b: PetBehavior, step: number, rng: () => number): PetBehavior {
  const dx = b.tx - b.x;
  const dy = b.ty - b.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= step) {
    // Arrived — snap to the target and roll a new behaviour.
    return enter(chooseNext(b.state, rng), { ...b, x: b.tx, y: b.ty }, rng);
  }
  const facing: Facing = dx < 0 ? "left" : "right";
  return {
    ...b,
    x: b.x + (dx / dist) * step,
    y: b.y + (dy / dist) * step,
    facing,
    frames: b.frames + 1,
  };
}

/**
 * Advance the pet by one frame. Moving pets head toward their wander target
 * (scaled by the per-pet `speedMul`); static pets count down their hold. A new
 * state is drawn from the sequence tree whenever the current one finishes.
 * Returns a new `PetBehavior`; the input is never mutated.
 */
export function step(b: PetBehavior, speedMul: number, rng: () => number): PetBehavior {
  const spec = SPEC[b.state];
  if (spec.speed > 0) {
    return stepMoving(b, spec.speed * speedMul, rng);
  }
  const frames = b.frames + 1;
  if (frames > spec.hold) {
    return enter(chooseNext(b.state, rng), b, rng);
  }
  return { ...b, frames };
}
