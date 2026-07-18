import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import type { Attendee, EmoteType, JoinField, RoomConfig } from "../../shared/schema";
import { getRoster } from "../api";
import { makeBots } from "../room/bots";
import { matchesFilters, type FilterState } from "../room/filter";
import { FilterPanel } from "../room/FilterPanel";
import { ProfilePanel } from "../room/ProfilePanel";
import { Directory } from "../room/Directory";
import { usePresence } from "../room/presence";
import { playEmoteSound } from "../room/sfx";

const SpriteRoom = lazy(() =>
  import("../room/SpriteRoom").then((m) => ({ default: m.SpriteRoom })),
);

type RoomView = "sprite" | "directory";

const EMOTES: EmoteType[] = ["wave", "heart", "spark", "zzz"];
const EMOTE_UI: Record<EmoteType, { icon: string; label: string }> = {
  wave: { icon: "👋", label: "Wave" },
  heart: { icon: "❤️", label: "Heart" },
  spark: { icon: "✨", label: "Spark" },
  zzz: { icon: "💤", label: "Sleepy" },
};

interface RoomProps {
  roomId: string;
  attendeeId: string;
  config: RoomConfig;
  devMode: boolean;
}

/** The primary surface: a live pet stage with filtering + a directory toggle. */
export function Room({ roomId, attendeeId, config, devMode }: RoomProps) {
  const [roster, setRoster] = useState<Attendee[]>([]);
  const [filters, setFilters] = useState<FilterState>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<RoomView>("sprite");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Re-fetch the roster when a presence message names an attendee we don't
  // have a profile for yet, so the directory and "joined" count stay live as
  // new people enter. Memoised so the WS effect does not reopen on every
  // roster change.
  const refreshRoster = useCallback(() => {
    getRoster(roomId, attendeeId)
      .then(setRoster)
      .catch(console.error);
  }, [roomId, attendeeId]);

  const { presentIds, emotes, sendEmote } = usePresence(
    roomId,
    attendeeId,
    roster,
    devMode,
    refreshRoster,
  );

  useEffect(() => {
    if (devMode) {
      getRoster(roomId, attendeeId)
        .then((joined) => setRoster(withBots(joined, config)))
        .catch(() => setRoster(withBots([makeLocalFallback(attendeeId, config)], config)));
    } else {
      refreshRoster();
    }
  }, [devMode, roomId, attendeeId, config, refreshRoster]);

  const matches = useMemo(
    () => new Set(roster.filter((a) => matchesFilters(a, filters)).map((a) => a.id)),
    [roster, filters],
  );
  const selectedAttendee = roster.find((a) => a.id === selected) ?? null;
  const filteredRoster = roster.filter((a) => matches.has(a.id));
  const activeFilterCount = useMemo(
    () => Object.values(filters).reduce((n, s) => n + s.size, 0),
    [filters],
  );

  return (
    <div className="room">
      <header className="room__bar">
        <div className="room__ident">
          <h1 className="room__title">{config.title}</h1>
          {config.purpose && <p className="room__purpose">{config.purpose}</p>}
        </div>
        <div className="room__status">
          <span className="room__code" title="Room code — share to invite">
            <span className="room__code-label">Code</span>
            <span className="room__code-value">{roomId}</span>
          </span>
          <span className="room__count" title="People currently in the room">
            <span className="room__live" aria-hidden="true" />
            {presentIds.length} here
          </span>
          <span
            className="room__count room__count--muted room__count--joined"
            title="Everyone who has joined"
          >
            {roster.length} joined
          </span>
        </div>
        <div className="room__actions">
          <button
            type="button"
            className={`room__filters-btn${filtersOpen ? " room__filters-btn--on" : ""}`}
            aria-pressed={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
          >
            Filters
            {activeFilterCount > 0 && (
              <span className="room__filters-count">{activeFilterCount}</span>
            )}
          </button>
          <div className="toggle" role="group" aria-label="Room view">
            <button
              className={view === "sprite" ? "on" : ""}
              onClick={() => setView("sprite")}
            >
              2D
            </button>
            <button
              className={view === "directory" ? "on" : ""}
              onClick={() => setView("directory")}
            >
              List
            </button>
          </div>
          {devMode && <span className="badge">dev · bots</span>}
        </div>
      </header>

      <div className="room__body">
        <FilterPanel
          schema={config.joinSchema}
          roster={roster}
          filters={filters}
          onChange={setFilters}
          matchCount={matches.size}
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
        />

        <main className="room__main">
          {view === "sprite" && (
            <Suspense fallback={<div className="centered">Entering room…</div>}>
              <SpriteRoom
                roomTitle={config.title}
                roster={roster}
                presentIds={presentIds}
                emotes={emotes}
                matches={matches}
                selected={selected}
                selfId={attendeeId}
                onSelect={setSelected}
              />
            </Suspense>
          )}
          {view === "directory" && (
            <Directory
              roster={filteredRoster}
              schema={config.joinSchema}
              selfId={attendeeId}
              onSelect={(a) => setSelected(a.id)}
            />
          )}

          <div className="emotebar">
            {EMOTES.map((e) => (
              <button
                key={e}
                type="button"
                aria-label={EMOTE_UI[e].label}
                title={EMOTE_UI[e].label}
                onClick={() => {
                  playEmoteSound(e);
                  sendEmote(e);
                }}
              >
                <span aria-hidden="true">{EMOTE_UI[e].icon}</span>
              </button>
            ))}
          </div>
        </main>

        {selectedAttendee && (
          <ProfilePanel
            attendee={selectedAttendee}
            schema={config.joinSchema}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  );
}

function withBots(realRoster: Attendee[], config: RoomConfig): Attendee[] {
  const seen = new Set(realRoster.map((a) => a.id));
  return [...realRoster, ...makeBots(config).filter((a) => !seen.has(a.id))];
}

function makeLocalFallback(attendeeId: string, config: RoomConfig): Attendee {
  const answers = Object.fromEntries(
    config.joinSchema.map((field) => [field.key, fallbackAnswer(field)]),
  );
  return {
    id: attendeeId,
    displayName: "You",
    avatar: { species: "cat", color: "#9bbc0f" },
    answers,
    joinedAt: Date.now(),
  };
}

function fallbackAnswer(field: JoinField): string | string[] {
  const key = `${field.key} ${field.label}`.toLowerCase();
  if (field.type === "multiselect") return field.options?.slice(0, 2) ?? ["Joined"];
  if (field.type === "select") return field.options?.[0] ?? "Joined";
  if (field.type === "url") return "https://linkedin.com/in/you";
  if (key.includes("role") || key.includes("title")) return "Participant";
  if (key.includes("company") || key.includes("org")) return "Independent";
  if (key.includes("location") || key.includes("city")) return "Local room";
  if (key.includes("email")) return "you@example.com";
  return "Joined from this browser";
}
