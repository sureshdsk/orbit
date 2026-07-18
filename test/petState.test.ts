import { describe, expect, it } from "vitest";
import {
  energyOf,
  initialBehavior,
  poseOf,
  step,
  type BehaviorState,
  type Facing,
  type PetBehavior,
} from "../src/app/room/sprite/petState";

/** Deterministic rng cycling through fixed values, for reproducible tests. */
function seq(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

function pet(over: Partial<PetBehavior>): PetBehavior {
  return {
    state: "idle",
    x: 0.5,
    y: 0.5,
    tx: 0.5,
    ty: 0.5,
    frames: 0,
    facing: "right",
    ...over,
  };
}

describe("poseOf", () => {
  it("maps states to their visual pose", () => {
    const cases: [BehaviorState, string][] = [
      ["idle", "idle"],
      ["stand", "stand"],
      ["sleep", "lie"],
      ["walk", "walk"],
      ["run", "run"],
    ];
    for (const [state, expected] of cases) {
      expect(poseOf(state)).toBe(expected);
    }
  });
});

describe("energyOf", () => {
  it("reads full while running and drains toward empty at rest", () => {
    const cases: [BehaviorState, number][] = [
      ["run", 1],
      ["walk", 0.78],
      ["stand", 0.5],
      ["idle", 0.4],
      ["sleep", 0.14],
    ];
    for (const [state, expected] of cases) {
      expect(energyOf(state)).toBeCloseTo(expected);
    }
  });

  it("ranks active states above resting ones", () => {
    expect(energyOf("run")).toBeGreaterThan(energyOf("walk"));
    expect(energyOf("walk")).toBeGreaterThan(energyOf("idle"));
    expect(energyOf("idle")).toBeGreaterThan(energyOf("sleep"));
  });

  it("stays within the [0,1] range for every state", () => {
    for (const state of ["idle", "stand", "sleep", "walk", "run"] as BehaviorState[]) {
      const e = energyOf(state);
      expect(e).toBeGreaterThanOrEqual(0);
      expect(e).toBeLessThanOrEqual(1);
    }
  });
});

describe("initialBehavior", () => {
  it("starts idle at a point inside the floor margins, target on itself", () => {
    const b = initialBehavior(seq([0.5, 0.5]));
    expect(b.state).toBe("idle");
    expect(b.x).toBeGreaterThanOrEqual(0.06);
    expect(b.x).toBeLessThanOrEqual(0.94);
    expect(b.tx).toBe(b.x);
    expect(b.ty).toBe(b.y);
    expect(b.frames).toBe(0);
  });
});

describe("step — static states", () => {
  it("holds while under the hold time", () => {
    const b = step(pet({ state: "idle", frames: 10 }), 1, seq([0]));
    expect(b.state).toBe("idle");
    expect(b.frames).toBe(11);
  });

  it("transitions once the hold time is exceeded and seeds a wander target", () => {
    // idle hold = 48; first sequence edge (rng 0) is walk.
    const b = step(pet({ state: "idle", frames: 48 }), 1, seq([0, 0.5, 0.5]));
    expect(b.state).toBe("walk");
    expect(b.frames).toBe(0);
    expect(b.tx).toBeGreaterThanOrEqual(0.06);
    expect(b.tx).toBeLessThanOrEqual(0.94);
  });
});

describe("step — moving states", () => {
  it("advances toward the target and faces right when heading right", () => {
    const b = step(pet({ state: "walk", tx: 0.9, ty: 0.5, facing: "left" }), 1, seq([0]));
    expect(b.state).toBe("walk");
    expect(b.x).toBeCloseTo(0.507); // 0.5 + walk speed 0.007
    expect(b.y).toBeCloseTo(0.5);
    expect(b.facing).toBe("right" as Facing);
  });

  it("faces left when heading left", () => {
    const b = step(pet({ state: "walk", tx: 0.1, ty: 0.5, facing: "right" }), 1, seq([0]));
    expect(b.x).toBeCloseTo(0.493);
    expect(b.facing).toBe("left" as Facing);
  });

  it("arrives at a near target, snaps to it, and rolls a new state", () => {
    // run speed 0.014; target 0.005 away → within one step.
    const b = step(pet({ state: "run", tx: 0.505, ty: 0.5 }), 1, seq([0, 0.5, 0.5]));
    expect(b.state).toBe("idle"); // run's first sequence edge
    expect(b.x).toBeCloseTo(0.505);
    expect(b.y).toBeCloseTo(0.5);
  });
});
