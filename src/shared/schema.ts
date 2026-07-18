/**
 * Shared contract between the Worker/Durable Object and the React app.
 *
 * A room is defined entirely by its creator: the `JoinField[]` schema drives
 * storage, the dynamic join form, the profile view, and the filter UI. Nothing
 * about job role / company / LinkedIn is hardcoded — it is all just fields.
 */

/** Supported field input types for a room's creator-defined join form. */
export type FieldType = "text" | "url" | "select" | "multiselect";

/** One creator-defined question attendees answer before joining a room. */
export interface JoinField {
  /** Stable machine key used as the property name in `Attendee.answers`. */
  key: string;
  /** Human label shown on the form and profile. */
  label: string;
  type: FieldType;
  required: boolean;
  /** Whether this field appears in the room's filter panel. */
  filterable: boolean;
  /** Allowed values for `select` / `multiselect` fields. */
  options?: string[];
}

/** A pet avatar choice. */
export interface Avatar {
  species: PetSpecies;
  /** Hex colour (e.g. "#9bbc0f") tinting the pet. */
  color: string;
}

export const PET_SPECIES = [
  "cat",
  "dog",
  "fox",
  "rabbit",
  "panda",
  "frog",
  "owl",
  "penguin",
] as const;
export type PetSpecies = (typeof PET_SPECIES)[number];

/** Public room configuration returned to any client that opens the room. */
export interface RoomConfig {
  id: string;
  title: string;
  purpose: string;
  joinSchema: JoinField[];
  createdAt: number;
}

/** A joined attendee. Profiles are open in v1 — every field is readable. */
export interface Attendee {
  id: string;
  displayName: string;
  avatar: Avatar;
  /** Answers keyed by `JoinField.key`. Multiselect values are string[]. */
  answers: Record<string, string | string[]>;
  joinedAt: number;
}

/** Request body for creating a room. */
export interface CreateRoomBody {
  title: string;
  purpose: string;
  joinSchema: JoinField[];
}

/** Response after creating a room — the creatorToken is shown once. */
export interface CreateRoomResult {
  id: string;
  creatorToken: string;
}

/** Request body for joining a room. */
export interface JoinRoomBody {
  displayName: string;
  avatar: Avatar;
  answers: Record<string, string | string[]>;
}

/** Response after joining — `attendeeId` authenticates later roster reads. */
export interface JoinRoomResult {
  attendeeId: string;
}

// ---------------------------------------------------------------------------
// WebSocket presence protocol (client <-> Room Durable Object).
// ---------------------------------------------------------------------------

/** Emote reactions a pet can play. */
export type EmoteType = "wave" | "heart" | "spark" | "zzz";

/** Live position + activity state for one attendee. Transient (in-memory). */
export interface Presence {
  attendeeId: string;
  x: number;
  y: number;
  state: "idle" | "walking";
}

/** Messages sent from a client up to the Durable Object. */
export type ClientMessage =
  | { type: "hello"; attendeeId: string }
  | { type: "move"; x: number; y: number; state: Presence["state"] }
  | { type: "emote"; emote: EmoteType };

/** Messages broadcast from the Durable Object down to clients. */
export type ServerMessage =
  | { type: "snapshot"; presence: Presence[] }
  | { type: "joined"; presence: Presence }
  | { type: "left"; attendeeId: string }
  | { type: "moved"; presence: Presence }
  | { type: "emoted"; attendeeId: string; emote: EmoteType };
