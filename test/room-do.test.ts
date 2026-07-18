import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { CreateRoomBody, JoinRoomBody } from "../src/shared/schema";

declare module "cloudflare:test" {
  interface ProvidedEnv extends Env {}
}

const roomBody: CreateRoomBody = {
  title: "HackDay",
  purpose: "team up",
  joinSchema: [
    { key: "role", label: "Role", type: "text", required: true, filterable: true },
    { key: "skills", label: "Skills", type: "multiselect", required: false, filterable: true },
  ],
};

const joinBody: JoinRoomBody = {
  displayName: "Ada",
  avatar: { species: "fox", color: "#7c5cff" },
  answers: { role: "frontend", skills: ["react", "css"], bogus: "dropped" },
};

describe("RoomDO", () => {
  it("creates a room once and returns its config", async () => {
    const stub = env.ROOM.getByName("room-create");
    expect(await stub.createRoom("room-create", "tok", roomBody)).toBe(true);
    // second create is rejected (idempotency guard)
    expect(await stub.createRoom("room-create", "tok", roomBody)).toBe(false);
    const config = await stub.getConfig();
    expect(config?.title).toBe("HackDay");
    expect(config?.joinSchema).toHaveLength(2);
  });

  it("stores only schema-declared answer keys on join", async () => {
    const stub = env.ROOM.getByName("room-join");
    await stub.createRoom("room-join", "tok", roomBody);
    const attendeeId = await stub.join(joinBody);
    const roster = await stub.getRoster(attendeeId);
    expect(roster).toHaveLength(1);
    expect(roster[0].answers).toEqual({ role: "frontend", skills: ["react", "css"] });
    expect(roster[0].answers).not.toHaveProperty("bogus");
  });

  it("refuses roster reads from non-members", async () => {
    const stub = env.ROOM.getByName("room-guard");
    await stub.createRoom("room-guard", "tok", roomBody);
    await expect(stub.getRoster("not-a-member")).rejects.toThrow(/member/);
  });
});
