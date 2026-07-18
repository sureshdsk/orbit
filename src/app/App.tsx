import { useEffect, useState } from "react";
import type { RoomConfig } from "../shared/schema";
import { getRoom } from "./api";
import { CreateRoom } from "./pages/CreateRoom";
import { JoinRoom } from "./pages/JoinRoom";
import { Room } from "./pages/Room";
import { isDevBotMode, loadAttendeeId, navigate, useRoute } from "./util";

/** Hash router: home is join-first; `#/create`; `#/room/:id` is Join-then-Room. */
export function App() {
  const route = useRoute();
  if (route[0] === "room" && route[1]) {
    return <RoomRoute roomId={route[1]} />;
  }
  if (route[0] === "create") {
    return (
      <div className="shell">
        <nav className="topnav">
          <button className="brand" onClick={() => navigate("")}>🪐 Orbit</button>
        </nav>
        <CreateRoom />
      </div>
    );
  }
  return <Home />;
}

/** Join-first landing: the code field is the hero, "create" is a secondary CTA. */
function Home() {
  return (
    <div className="shell home">
      <nav className="topnav">
        <button className="brand" onClick={() => navigate("")}>🪐 Orbit</button>
      </nav>
      <main className="home__main">
        <div className="home__hero">
          <h1 className="home__title">Join your room</h1>
          <p className="home__sub muted">Enter the 6-digit code from your host.</p>
          <JoinByCode />
          <div className="home__divider" aria-hidden="true"><span>or</span></div>
          <button
            className="btn btn--ghost home__create"
            onClick={() => navigate("create")}
          >
            Create a new room
          </button>
        </div>
      </main>
    </div>
  );
}

/** Compact join-by-code field used inside the home hero. */
function JoinByCode() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const normalized = code.trim().padStart(6, "0");
    if (!/^\d{6}$/.test(normalized)) {
      setError("Enter a 6-digit code.");
      return;
    }
    navigate(`room/${normalized}`);
  }

  return (
    <div className="home__joinfield">
      <div className="home__join">
        <input
          className="joincode__input"
          value={code}
          onChange={(e) => {
            setError(null);
            setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder="123456"
          inputMode="numeric"
          maxLength={6}
          aria-label="Room code"
          autoFocus
        />
        <button className="btn btn--primary" onClick={submit}>Join</button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function RoomRoute({ roomId }: { roomId: string }) {
  const [config, setConfig] = useState<RoomConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attendeeId, setAttendeeId] = useState<string | null>(() =>
    loadAttendeeId(roomId),
  );
  const devMode = isDevBotMode();

  useEffect(() => {
    getRoom(roomId).then(setConfig).catch((e) => setError(String(e.message ?? e)));
  }, [roomId]);

  if (error) return <Centered>Room not found.</Centered>;
  if (!config) return <Centered>Loading room…</Centered>;

  if (!attendeeId) {
    return (
      <div className="shell">
        <JoinRoom roomId={roomId} config={config} onJoined={setAttendeeId} />
      </div>
    );
  }
  return (
    <Room roomId={roomId} attendeeId={attendeeId} config={config} devMode={devMode} />
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="centered">{children}</div>;
}
