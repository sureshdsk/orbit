import { useState } from "react";
import type { Avatar, JoinField, RoomConfig } from "../../shared/schema";
import { PET_SPECIES } from "../../shared/schema";
import { joinRoom } from "../api";
import { saveAttendeeId } from "../util";

const COLORS = ["#0f380f", "#306230", "#8bac0f", "#9bbc0f"];
const FACE: Record<string, string> = {
  cat: "🐱", dog: "🐶", fox: "🦊", rabbit: "🐰",
  panda: "🐼", frog: "🐸", owl: "🦉", penguin: "🐧",
};

interface JoinRoomProps {
  roomId: string;
  config: RoomConfig;
  onJoined: (attendeeId: string) => void;
}

/** Renders the creator's schema as a form and lets the user pick a pet. */
export function JoinRoom({ roomId, config, onJoined }: JoinRoomProps) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<Avatar>({ species: "cat", color: COLORS[0] });
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function setAnswer(key: string, value: string | string[]) {
    setAnswers((a) => ({ ...a, [key]: value }));
  }

  async function submit() {
    setError(null);
    const missing = config.joinSchema.find(
      (f) => f.required && !hasValue(answers[f.key]),
    );
    if (!name.trim() || missing) {
      setError(missing ? `“${missing.label}” is required.` : "Add your name.");
      return;
    }
    setBusy(true);
    try {
      const { attendeeId } = await joinRoom(roomId, { displayName: name, avatar, answers });
      saveAttendeeId(roomId, attendeeId);
      onJoined(attendeeId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <h1>{config.title}</h1>
      <p className="muted">{config.purpose}</p>

      <label className="field">
        <span>Display name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>

      {config.joinSchema.map((f) => (
        <FieldInput key={f.key} field={f} value={answers[f.key]} onChange={(v) => setAnswer(f.key, v)} />
      ))}

      <h2>Pick your pet</h2>
      <div className="pet-picker">
        {PET_SPECIES.map((s) => (
          <button
            key={s}
            className={`pet-opt${avatar.species === s ? " on" : ""}`}
            onClick={() => setAvatar((a) => ({ ...a, species: s }))}
          >
            {FACE[s]}
          </button>
        ))}
      </div>
      <div className="color-picker">
        {COLORS.map((c) => (
          <button
            key={c}
            className={`color-opt${avatar.color === c ? " on" : ""}`}
            style={{ background: c }}
            onClick={() => setAvatar((a) => ({ ...a, color: c }))}
            aria-label={`colour ${c}`}
          />
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      <button className="btn btn--primary" disabled={busy} onClick={submit}>
        {busy ? "Joining…" : "Enter room"}
      </button>
    </div>
  );
}

function hasValue(v: string | string[] | undefined): boolean {
  return Array.isArray(v) ? v.length > 0 : Boolean(v && v.trim());
}

/** One input rendered from a schema field. */
function FieldInput({
  field,
  value,
  onChange,
}: {
  field: JoinField;
  value: string | string[] | undefined;
  onChange: (v: string | string[]) => void;
}) {
  const label = (
    <span>
      {field.label}
      {field.required && <em className="req"> *</em>}
    </span>
  );

  if (field.type === "select") {
    return (
      <label className="field">
        {label}
        <select value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {field.options?.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </label>
    );
  }

  if (field.type === "multiselect") {
    const selected = new Set(Array.isArray(value) ? value : []);
    return (
      <div className="field">
        {label}
        <div className="chips">
          {field.options?.map((o) => (
            <button
              key={o}
              type="button"
              className={`chip${selected.has(o) ? " chip--on" : ""}`}
              onClick={() => {
                const next = new Set(selected);
                next.has(o) ? next.delete(o) : next.add(o);
                onChange([...next]);
              }}
            >
              {o}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <label className="field">
      {label}
      <input
        type={field.type === "url" ? "url" : "text"}
        value={(value as string) ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.type === "url" ? "https://…" : ""}
      />
    </label>
  );
}
