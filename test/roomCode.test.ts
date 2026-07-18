import { describe, expect, it } from "vitest";
import { allocateRoomCode, roomCode } from "../src/worker/roomCode";

describe("roomCode", () => {
  it("is always a 6-digit numeric string", () => {
    for (let i = 0; i < 1000; i++) {
      expect(roomCode()).toMatch(/^\d{6}$/);
    }
  });

  it("zero-pads small values", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) seen.add(roomCode());
    // With 5000 draws from a 1M space, we expect at least one "0xxxxx" code.
    expect([...seen].some((c) => c.startsWith("0"))).toBe(true);
  });

  it("produces a varied sample", () => {
    const codes = new Set(Array.from({ length: 200 }, () => roomCode()));
    expect(codes.size).toBeGreaterThan(50);
  });
});

describe("allocateRoomCode", () => {
  it("returns the first code the create callback accepts", async () => {
    let attempts = 0;
    const code = await allocateRoomCode((c) => {
      attempts++;
      return Promise.resolve(attempts === 3);
    });
    expect(code).not.toBeNull();
    expect(attempts).toBe(3);
  });

  it("retries past collisions until a free code is found", async () => {
    const taken = new Set(["000001", "000002"]);
    const code = await allocateRoomCode((c) =>
      Promise.resolve(!taken.has(c)),
    );
    expect(code).not.toBeNull();
    expect(taken.has(code as string)).toBe(false);
  });

  it("gives up after maxAttempts of continuous collisions", async () => {
    const code = await allocateRoomCode(() => Promise.resolve(false), 5);
    expect(code).toBeNull();
  });
});
