import { describe, expect, it } from "vitest";
import {
  LIMITS,
  validateCreateRoom,
  validateJoinRoom,
} from "../src/shared/validate";
import type {
  CreateRoomBody,
  JoinRoomBody,
} from "../src/shared/schema";

const validField = {
  key: "role",
  label: "Role",
  type: "text" as const,
  required: true,
  filterable: true,
};

const validRoom = {
  title: "HackDay",
  purpose: "team up",
  joinSchema: [validField],
} satisfies CreateRoomBody;

const validJoin = {
  displayName: "Ada",
  avatar: { species: "fox", color: "#7c5cff" },
  answers: { role: "frontend" },
} satisfies JoinRoomBody;

describe("validateCreateRoom — happy paths", () => {
  it("accepts a minimal valid body", () => {
    expect(validateCreateRoom(validRoom)).toBeNull();
  });

  it("accepts select/multiselect fields with options", () => {
    const body: CreateRoomBody = {
      title: "Room",
      purpose: "",
      joinSchema: [
        {
          key: "skills",
          label: "Skills",
          type: "multiselect",
          required: false,
          filterable: true,
          options: ["react", "go"],
        },
      ],
    };
    expect(validateCreateRoom(body)).toBeNull();
  });
});

describe("validateCreateRoom — shape failures", () => {
  it("rejects non-objects", () => {
    expect(validateCreateRoom(null)).toBe("invalid room");
    expect(validateCreateRoom("x")).toBe("invalid room");
    expect(validateCreateRoom([])).toBe("invalid room");
  });

  it("rejects empty titles", () => {
    expect(validateCreateRoom({ ...validRoom, title: "   " })).toMatch(/title/);
  });

  it("rejects oversized titles", () => {
    expect(
      validateCreateRoom({ ...validRoom, title: "x".repeat(LIMITS.title + 1) }),
    ).toMatch(/title/);
  });

  it("rejects oversized purpose", () => {
    expect(
      validateCreateRoom({
        ...validRoom,
        purpose: "x".repeat(LIMITS.purpose + 1),
      }),
    ).toMatch(/purpose/);
  });

  it("rejects an empty schema", () => {
    expect(
      validateCreateRoom({ ...validRoom, joinSchema: [] }),
    ).toMatch(/join question/);
  });

  it("rejects too many fields", () => {
    const tooMany = Array.from({ length: LIMITS.fieldCount + 1 }, (_, i) => ({
      ...validField,
      key: `f${i}`,
      label: `F${i}`,
    }));
    expect(
      validateCreateRoom({ ...validRoom, joinSchema: tooMany }),
    ).toMatch(/too many/);
  });

  it("rejects duplicate keys", () => {
    expect(
      validateCreateRoom({
        ...validRoom,
        joinSchema: [
          { ...validField, key: "role" },
          { ...validField, key: "role", label: "Other" },
        ],
      }),
    ).toMatch(/duplicate/);
  });
});

describe("validateCreateRoom — field failures", () => {
  it("rejects bad key characters", () => {
    expect(
      validateCreateRoom({
        ...validRoom,
        joinSchema: [{ ...validField, key: "Role!" }],
      }),
    ).toMatch(/field key/);
  });

  it("rejects an oversized key", () => {
    expect(
      validateCreateRoom({
        ...validRoom,
        joinSchema: [{ ...validField, key: "x".repeat(LIMITS.key + 1) }],
      }),
    ).toMatch(/field key/);
  });

  it("rejects an oversized label", () => {
    expect(
      validateCreateRoom({
        ...validRoom,
        joinSchema: [{ ...validField, label: "x".repeat(LIMITS.label + 1) }],
      }),
    ).toMatch(/label/);
  });

  it("rejects an unknown type", () => {
    expect(
      validateCreateRoom({
        ...validRoom,
        joinSchema: [{ ...validField, type: "textarea" as never }],
      }),
    ).toMatch(/invalid type/);
  });

  it("rejects too many options", () => {
    expect(
      validateCreateRoom({
        ...validRoom,
        joinSchema: [
          {
            key: "skills",
            label: "Skills",
            type: "multiselect",
            required: false,
            filterable: true,
            options: Array.from(
              { length: LIMITS.optionsPerField + 1 },
              (_, i) => `o${i}`,
            ),
          },
        ],
      }),
    ).toMatch(/too many options/);
  });

  it("rejects an oversized option", () => {
    expect(
      validateCreateRoom({
        ...validRoom,
        joinSchema: [
          {
            key: "skills",
            label: "Skills",
            type: "select",
            required: false,
            filterable: true,
            options: ["x".repeat(LIMITS.optionLength + 1)],
          },
        ],
      }),
    ).toMatch(/option/);
  });
});

describe("validateJoinRoom", () => {
  it("accepts a valid body", () => {
    expect(validateJoinRoom(validJoin)).toBeNull();
  });

  it("rejects non-objects", () => {
    expect(validateJoinRoom(null)).toBe("invalid join");
    expect(validateJoinRoom("x")).toBe("invalid join");
  });

  it("rejects empty display name", () => {
    expect(validateJoinRoom({ ...validJoin, displayName: "  " })).toMatch(
      /display name/,
    );
  });

  it("rejects oversized display name", () => {
    expect(
      validateJoinRoom({
        ...validJoin,
        displayName: "x".repeat(LIMITS.displayName + 1),
      }),
    ).toMatch(/display name/);
  });

  it("rejects unknown species", () => {
    expect(
      validateJoinRoom({
        ...validJoin,
        avatar: { species: "dragon", color: "#7c5cff" },
      }),
    ).toMatch(/species/);
  });

  it("rejects non-hex colors", () => {
    expect(
      validateJoinRoom({
        ...validJoin,
        avatar: { species: "fox", color: "red" },
      }),
    ).toMatch(/color/);
    expect(
      validateJoinRoom({
        ...validJoin,
        avatar: { species: "fox", color: "#abc" },
      }),
    ).toMatch(/color/);
  });

  it("rejects non-object answers", () => {
    expect(
      validateJoinRoom({ ...validJoin, answers: "nope" as unknown as never }),
    ).toMatch(/answers/);
  });
});
