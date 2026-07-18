import type { Attendee, JoinField } from "../../shared/schema";
import { filterableOptions, type FilterState } from "./filter";

interface FilterPanelProps {
  schema: JoinField[];
  roster: Attendee[];
  filters: FilterState;
  onChange: (next: FilterState) => void;
  matchCount: number;
  /** Mobile drawer state: when false the panel is hidden on small screens. */
  open?: boolean;
  /** When provided, a close affordance is shown (mobile drawer mode). */
  onClose?: () => void;
}

/** Auto-generated filter controls, one group per filterable field. */
export function FilterPanel({
  schema,
  roster,
  filters,
  onChange,
  matchCount,
  open = true,
  onClose,
}: FilterPanelProps) {
  const groups = filterableOptions(schema, roster);

  function toggle(key: string, value: string) {
    const next: FilterState = {};
    for (const [k, set] of Object.entries(filters)) next[k] = new Set(set);
    const set = next[key] ?? (next[key] = new Set());
    if (set.has(value)) set.delete(value);
    else set.add(value);
    onChange(next);
  }

  const anyActive = Object.values(filters).some((s) => s.size > 0);

  return (
    <aside
      className={`panel filters${open ? " panel--open" : ""}${onClose ? " panel--drawer" : ""}`}
      aria-hidden={!open}
    >
      <div className="filters__head">
        <h2>Filter</h2>
        <span className="filters__count">{matchCount} match</span>
        {onClose && (
          <button
            type="button"
            className="panel__close"
            onClick={onClose}
            aria-label="Close filters"
          >
            ×
          </button>
        )}
      </div>
      {groups.length === 0 && <p className="muted">No filterable fields.</p>}
      {groups.map(({ field, values }) => (
        <div key={field.key} className="filters__group">
          <h3>{field.label}</h3>
          <div className="chips">
            {values.map((v) => {
              const on = filters[field.key]?.has(v) ?? false;
              return (
                <button
                  key={v}
                  type="button"
                  className={`chip${on ? " chip--on" : ""}`}
                  onClick={() => toggle(field.key, v)}
                >
                  {v}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {anyActive && (
        <button className="btn btn--ghost" onClick={() => onChange({})}>
          Clear filters
        </button>
      )}
    </aside>
  );
}
