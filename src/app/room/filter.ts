import type { Attendee, JoinField } from "../../shared/schema";

/** Selected filter values, keyed by field key. Empty set = field inactive. */
export type FilterState = Record<string, Set<string>>;

/** Normalise an answer to a flat list of string values for matching. */
function answerValues(a: Attendee, key: string): string[] {
  const v = a.answers[key];
  if (Array.isArray(v)) return v;
  return v ? [v] : [];
}

/**
 * True if the attendee satisfies every active filter (AND across fields,
 * OR within a field's selected values). An attendee with no value for an
 * active field does not match.
 */
export function matchesFilters(a: Attendee, filters: FilterState): boolean {
  for (const [key, selected] of Object.entries(filters)) {
    if (selected.size === 0) continue;
    const values = answerValues(a, key);
    if (!values.some((v) => selected.has(v))) return false;
  }
  return true;
}

/**
 * Distinct values present in the roster for each filterable field — this is
 * what populates the auto-generated filter panel (no hardcoded options).
 */
export function filterableOptions(
  schema: JoinField[],
  roster: Attendee[],
): { field: JoinField; values: string[] }[] {
  return schema
    .filter((f) => f.filterable)
    .map((field) => {
      const values = new Set<string>();
      for (const a of roster) {
        for (const v of answerValues(a, field.key)) values.add(v);
      }
      return { field, values: [...values].sort() };
    })
    .filter((entry) => entry.values.length > 0);
}
