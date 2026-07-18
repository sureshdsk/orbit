import { describe, expect, it } from "vitest";
import { filterableOptions, matchesFilters } from "../src/app/room/filter";
import type { Attendee, JoinField } from "../src/shared/schema";

const schema: JoinField[] = [
  { key: "role", label: "Role", type: "select", required: true, filterable: true },
  { key: "company", label: "Company", type: "text", required: false, filterable: true },
  { key: "linkedin", label: "LinkedIn", type: "url", required: false, filterable: false },
];

function attendee(id: string, answers: Attendee["answers"]): Attendee {
  return { id, displayName: id, avatar: { species: "cat", color: "#fff" }, answers, joinedAt: 0 };
}

const roster: Attendee[] = [
  attendee("a", { role: "frontend", company: "Acme", linkedin: "x" }),
  attendee("b", { role: "backend", company: "Acme" }),
  attendee("c", { role: "frontend", company: "Globex" }),
];

describe("matchesFilters", () => {
  it("matches everyone when no filters are active", () => {
    expect(roster.filter((a) => matchesFilters(a, {})).length).toBe(3);
  });

  it("filters by a single field value", () => {
    const f = { role: new Set(["frontend"]) };
    expect(roster.filter((a) => matchesFilters(a, f)).map((a) => a.id)).toEqual(["a", "c"]);
  });

  it("ORs within a field and ANDs across fields", () => {
    const f = { role: new Set(["frontend", "backend"]), company: new Set(["Acme"]) };
    expect(roster.filter((a) => matchesFilters(a, f)).map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("excludes attendees missing a value for an active field", () => {
    const f = { linkedin: new Set(["x"]) };
    expect(roster.filter((a) => matchesFilters(a, f)).map((a) => a.id)).toEqual(["a"]);
  });
});

describe("filterableOptions", () => {
  it("only surfaces filterable fields that have values", () => {
    const opts = filterableOptions(schema, roster);
    expect(opts.map((o) => o.field.key)).toEqual(["role", "company"]);
  });

  it("returns distinct sorted values per field", () => {
    const opts = filterableOptions(schema, roster);
    expect(opts.find((o) => o.field.key === "role")?.values).toEqual(["backend", "frontend"]);
  });
});
