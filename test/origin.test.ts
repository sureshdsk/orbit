import { describe, expect, it } from "vitest";
import { SELF } from "cloudflare:test";
import type { CreateRoomBody } from "../src/shared/schema";

/**
 * CSRF guard tests. Exercises the routed Worker via `SELF.fetch` so the
 * `requireSameOrigin` helper runs against real header parsing. Same-origin
 * cases share the request's own origin; cross-origin cases carry a hostile
 * Origin or `Sec-Fetch-Site`.
 */

const ORIGIN = "https://orbit.test";

function postJson(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  return SELF.fetch(`https://orbit.test${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const validRoom: CreateRoomBody = {
  title: "HackDay",
  purpose: "team up",
  joinSchema: [
    {
      key: "role",
      label: "Role",
      type: "text",
      required: true,
      filterable: true,
    },
  ],
};

describe("requireSameOrigin — POST /api/rooms", () => {
  it("rejects a cross-origin Origin header with 403", async () => {
    const res = await postJson("/api/rooms", validRoom, {
      origin: "https://evil.example",
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/cross-origin/);
  });

  it("rejects Sec-Fetch-Site: cross-site even without Origin", async () => {
    const res = await postJson("/api/rooms", validRoom, {
      "sec-fetch-site": "cross-site",
    });
    expect(res.status).toBe(403);
  });

  it("rejects Sec-Fetch-Site: same-site (strict same-origin)", async () => {
    const res = await postJson("/api/rooms", validRoom, {
      "sec-fetch-site": "same-site",
    });
    expect(res.status).toBe(403);
  });

  it("allows a same-origin request", async () => {
    const res = await postJson("/api/rooms", validRoom, { origin: ORIGIN });
    expect(res.status).toBe(200);
  });

  it("allows a request with no browser hints (curl / server-to-server)", async () => {
    const res = await postJson("/api/rooms", validRoom);
    expect(res.status).toBe(200);
  });

  it("allows Sec-Fetch-Site: same-origin", async () => {
    const res = await postJson("/api/rooms", validRoom, {
      origin: ORIGIN,
      "sec-fetch-site": "same-origin",
    });
    expect(res.status).toBe(200);
  });
});

describe("requireSameOrigin — POST /api/rooms/:id/join", () => {
  it("rejects a cross-origin join", async () => {
    const create = await postJson("/api/rooms", validRoom, { origin: ORIGIN });
    const { id } = (await create.json()) as { id: string };
    const res = await postJson(
      `/api/rooms/${id}/join`,
      {
        displayName: "Ada",
        avatar: { species: "fox", color: "#7c5cff" },
        answers: { role: "frontend" },
      },
      { origin: "https://evil.example" },
    );
    expect(res.status).toBe(403);
  });

  it("allows a same-origin join", async () => {
    const create = await postJson("/api/rooms", validRoom, { origin: ORIGIN });
    const { id } = (await create.json()) as { id: string };
    const res = await postJson(
      `/api/rooms/${id}/join`,
      {
        displayName: "Ada",
        avatar: { species: "fox", color: "#7c5cff" },
        answers: { role: "frontend" },
      },
      { origin: ORIGIN },
    );
    expect(res.status).toBe(200);
  });
});
