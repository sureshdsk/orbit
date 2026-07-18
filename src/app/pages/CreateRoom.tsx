import { useState } from "react";
import type { FieldType, JoinField } from "../../shared/schema";
import { createRoom } from "../api";
import { navigate } from "../util";

const FIELD_TYPES: FieldType[] = ["text", "url", "select", "multiselect"];

function blankField(): JoinField {
  return { key: "", label: "", type: "text", required: false, filterable: true };
}

/** Room creator flow: set purpose and build the custom join schema. */
export function CreateRoom() {
  const [title, setTitle] = useState("");
  const [purpose, setPurpose] = useState("");
  const [fields, setFields] = useState<JoinField[]>([
    { key: "role", label: "Job role", type: "text", required: true, filterable: true },
    { key: "company", label: "Company", type: "text", required: false, filterable: true },
    { key: "linkedin", label: "LinkedIn", type: "url", required: false, filterable: false },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function update(i: number, patch: Partial<JoinField>) {
    setFields((f) => f.map((field, idx) => (idx === i ? { ...field, ...patch } : field)));
  }

  async function submit() {
    setError(null);
    const joinSchema = fields
      .filter((f) => f.label.trim())
      .map((f) => ({ ...f, key: f.key.trim() || slug(f.label) }));
    if (!title.trim() || joinSchema.length === 0) {
      setError("Add a title and at least one question.");
      return;
    }
    setBusy(true);
    try {
      const { id, creatorToken } = await createRoom({ title, purpose, joinSchema });
      localStorage.setItem(`orbit:creator:${id}`, creatorToken);
      navigate(`room/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create room");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <h1>Create a room</h1>
      <p className="muted">Decide the purpose and what people fill in to join.</p>

      <label className="field">
        <span>Room title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="HackDay 2026 — team up" />
      </label>
      <label className="field">
        <span>Purpose</span>
        <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Find teammates & mentors" />
      </label>

      <h2>Join questions</h2>
      <div className="schema-builder">
        {fields.map((f, i) => (
          <div key={i} className="schema-row">
            <input
              className="schema-row__label"
              value={f.label}
              placeholder="Question label"
              onChange={(e) => update(i, { label: e.target.value })}
            />
            <select value={f.type} onChange={(e) => update(i, { type: e.target.value as FieldType })}>
              {FIELD_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            {(f.type === "select" || f.type === "multiselect") && (
              <input
                className="schema-row__opts"
                placeholder="options, comma, separated"
                value={f.options?.join(", ") ?? ""}
                onChange={(e) =>
                  update(i, { options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })
                }
              />
            )}
            <label className="chk">
              <input type="checkbox" checked={f.required} onChange={(e) => update(i, { required: e.target.checked })} />
              req
            </label>
            <label className="chk">
              <input type="checkbox" checked={f.filterable} onChange={(e) => update(i, { filterable: e.target.checked })} />
              filter
            </label>
            <button className="icon" onClick={() => setFields((fs) => fs.filter((_, idx) => idx !== i))} aria-label="Remove">
              ×
            </button>
          </div>
        ))}
        <button className="btn btn--ghost" onClick={() => setFields((f) => [...f, blankField()])}>
          + Add question
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      <button className="btn btn--primary" disabled={busy} onClick={submit}>
        {busy ? "Creating…" : "Create room"}
      </button>
    </div>
  );
}

function slug(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "field";
}
