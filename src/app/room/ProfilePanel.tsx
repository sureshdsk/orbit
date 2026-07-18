import type { Attendee, JoinField, PetSpecies } from "../../shared/schema";

const PET_FACE: Record<PetSpecies, string> = {
  cat: "🐱",
  dog: "🐶",
  fox: "🦊",
  rabbit: "🐰",
  panda: "🐼",
  frog: "🐸",
  owl: "🦉",
  penguin: "🐧",
};

interface ProfilePanelProps {
  attendee: Attendee;
  schema: JoinField[];
  onClose: () => void;
}

/** Full open profile for a clicked pet, including any URL/contact fields. */
export function ProfilePanel({ attendee, schema, onClose }: ProfilePanelProps) {
  return (
    <aside className="panel profile">
      <button className="profile__close" onClick={onClose} aria-label="Close">
        ×
      </button>
      <div
        className="profile__avatar"
        style={{ background: attendee.avatar.color }}
      >
        {PET_FACE[attendee.avatar.species]}
      </div>
      <h2>{attendee.displayName}</h2>
      <dl className="profile__fields">
        {schema.map((field) => (
          <div key={field.key}>
            <dt>{field.label}</dt>
            <dd>{renderValue(field, attendee.answers[field.key])}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

function renderValue(field: JoinField, value: string | string[] | undefined) {
  if (value == null || (Array.isArray(value) && value.length === 0)) {
    return <span className="muted">—</span>;
  }
  if (field.type === "url" && typeof value === "string") {
    const safe = safeHttpUrl(value);
    if (safe) {
      return (
        <a href={safe} target="_blank" rel="noopener noreferrer">
          {value}
        </a>
      );
    }
  }
  return <span>{Array.isArray(value) ? value.join(", ") : value}</span>;
}

/**
 * Return the URL only if it is http(s); otherwise null. Blocks `javascript:`,
 * `data:` and other schemes an attendee could supply to run script on click.
 */
function safeHttpUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
