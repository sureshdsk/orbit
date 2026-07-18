/**
 * Pure input validators for the Worker's request bodies. They run before the
 * request is forwarded to a Durable Object, so a malicious or buggy creator
 * can never land oversized or malformed data in SQLite. Each returns `null`
 * on success or a human-readable error string on failure.
 */

import {
  PET_SPECIES,
  type CreateRoomBody,
  type JoinField,
  type JoinRoomBody,
} from "./schema";

/** Field-size limits; tuned for display, storage, and form UX. */
export const LIMITS = {
  title: 120,
  purpose: 400,
  fieldCount: 20,
  key: 40,
  label: 80,
  optionsPerField: 50,
  optionLength: 80,
  displayName: 80,
  color: 7,
} as const;

const KEY_RE = /^[a-z0-9_]+$/;
const COLOR_RE = /^#[0-9a-f]{6}$/i;

/** Validate a create-room request, or return an error string. */
export function validateCreateRoom(body: unknown): string | null {
  if (!isObject(body)) return "invalid room";
  const b = body as Partial<CreateRoomBody>;

  if (typeof b.title !== "string" || !b.title.trim()) return "title is required";
  if (b.title.length > LIMITS.title) return `title exceeds ${LIMITS.title} characters`;

  if (typeof b.purpose !== "string") return "purpose must be a string";
  if (b.purpose.length > LIMITS.purpose)
    return `purpose exceeds ${LIMITS.purpose} characters`;

  if (!Array.isArray(b.joinSchema) || b.joinSchema.length === 0)
    return "at least one join question is required";
  if (b.joinSchema.length > LIMITS.fieldCount)
    return `too many join questions (max ${LIMITS.fieldCount})`;

  for (const f of b.joinSchema) {
    const err = validateField(f);
    if (err) return err;
  }

  // Reject duplicate keys — they would collide as `answers` object keys.
  const keys = b.joinSchema.map((f) => (f as JoinField).key);
  if (new Set(keys).size !== keys.length) return "duplicate field keys";

  return null;
}

/** Validate one creator-defined join field, or return an error string. */
function validateField(field: unknown): string | null {
  if (!isObject(field)) return "invalid join field";
  const f = field as Partial<JoinField>;

  if (typeof f.key !== "string" || !KEY_RE.test(f.key))
    return `field key must match ${KEY_RE}`;
  if (f.key.length > LIMITS.key) return `field key exceeds ${LIMITS.key} characters`;

  if (typeof f.label !== "string" || !f.label.trim())
    return `field "${f.key}" is missing a label`;
  if (f.label.length > LIMITS.label)
    return `field "${f.key}" label exceeds ${LIMITS.label} characters`;

  const known: JoinField["type"][] = ["text", "url", "select", "multiselect"];
  if (!known.includes(f.type as JoinField["type"]))
    return `field "${f.key}" has an invalid type`;

  if (typeof f.required !== "boolean")
    return `field "${f.key}" required flag must be boolean`;
  if (typeof f.filterable !== "boolean")
    return `field "${f.key}" filterable flag must be boolean`;

  if (
    (f.type === "select" || f.type === "multiselect") &&
    Array.isArray(f.options)
  ) {
    if (f.options.length > LIMITS.optionsPerField)
      return `field "${f.key}" has too many options (max ${LIMITS.optionsPerField})`;
    for (const opt of f.options) {
      if (typeof opt !== "string" || !opt.trim())
        return `field "${f.key}" has an empty option`;
      if (opt.length > LIMITS.optionLength)
        return `field "${f.key}" option exceeds ${LIMITS.optionLength} characters`;
    }
  }

  return null;
}

/** Validate a join-room request, or return an error string. */
export function validateJoinRoom(body: unknown): string | null {
  if (!isObject(body)) return "invalid join";
  const b = body as Partial<JoinRoomBody>;

  if (typeof b.displayName !== "string" || !b.displayName.trim())
    return "display name is required";
  if (b.displayName.length > LIMITS.displayName)
    return `display name exceeds ${LIMITS.displayName} characters`;

  if (!isObject(b.avatar)) return "avatar is required";
  const a = b.avatar as { species?: unknown; color?: unknown };

  if (
    typeof a.species !== "string" ||
    !(PET_SPECIES as readonly string[]).includes(a.species)
  )
    return "invalid pet species";
  if (typeof a.color !== "string" || !COLOR_RE.test(a.color))
    return "color must be a #rrggbb hex string";

  if (!isObject(b.answers)) return "answers must be an object";

  return null;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
