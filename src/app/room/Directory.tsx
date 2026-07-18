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

interface DirectoryProps {
  roster: Attendee[];
  schema: JoinField[];
  selfId: string;
  onSelect: (attendee: Attendee) => void;
}

/** List/grid view over the same (already filtered) roster as the pet stage. */
export function Directory({ roster, schema, selfId, onSelect }: DirectoryProps) {
  const summaryFields = schema.filter((f) => f.filterable).slice(0, 3);
  return (
    <div className="directory">
      {roster.length === 0 && (
        <div className="directory__empty">
          <span>🔎</span>
          <p>No one matches yet.</p>
        </div>
      )}
      {roster.map((a) => (
        <button
          key={a.id}
          type="button"
          className={`directory-card${a.id === selfId ? " directory-card--self" : ""}`}
          onClick={() => onSelect(a)}
        >
          <span className="directory-card__avatar" style={{ background: a.avatar.color }}>
            {PET_FACE[a.avatar.species]}
          </span>
          <span className="directory-card__body">
            <span className="directory-card__topline">
              <span className="directory-card__name">{a.displayName}</span>
              {a.id === selfId && <span className="directory-card__you">You</span>}
              <span className="directory-card__pet">{a.avatar.species}</span>
            </span>
            <span className="directory-card__meta">
              {summaryFields.map((f) => renderSummary(a, f)).filter(Boolean).join(" · ")}
            </span>
          </span>
          <span className="directory-card__arrow" aria-hidden="true">›</span>
        </button>
      ))}
    </div>
  );
}

function renderSummary(attendee: Attendee, field: JoinField): string {
  const value = attendee.answers[field.key];
  if (!value || (Array.isArray(value) && value.length === 0)) return "";
  return Array.isArray(value) ? value.join(", ") : value;
}
