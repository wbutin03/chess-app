import { useEffect, useState } from "react";
import { Chessboard } from "react-chessboard";
import { API } from "./api";
import Filters from "./Filters";
import "./App.css";

const EMPTY = { players: [], color: "any", results: [], eco: "", yearFrom: "", yearTo: "" };
const PAGE = 50;

// Turn the filter object into a query string like ?player=A&player=B&color=white
function toParams(f, offset) {
  const p = new URLSearchParams({ limit: PAGE, offset });
  f.players.forEach((x) => p.append("player", x));
  if (f.color !== "any") p.set("color", f.color);
  f.results.forEach((x) => p.append("result", x));
  f.eco.split(",").map((s) => s.trim()).filter(Boolean).forEach((x) => p.append("eco", x));
  if (f.yearFrom) p.set("year_from", f.yearFrom);
  if (f.yearTo) p.set("year_to", f.yearTo);
  return p;
}

export default function App() {
  const [allPlayers, setAllPlayers] = useState([]); // for the filter checklist
  const [draft, setDraft] = useState(EMPTY);        // filters being edited
  const [applied, setApplied] = useState(EMPTY);    // filters actually in use
  const [games, setGames] = useState([]);
  const [total, setTotal] = useState(0);
  const [game, setGame] = useState(null);           // game currently open
  const [positions, setPositions] = useState([]);   // all positions of that game
  const [step, setStep] = useState(0);              // which position is showing

  // Load every player name once, for the filter list
  useEffect(() => {
    fetch(`${API}/players`).then((r) => r.json()).then(setAllPlayers).catch(console.error);
  }, []);

  // Fetch the first page whenever the applied filters change
  useEffect(() => {
    fetch(`${API}/games?${toParams(applied, 0)}`)
      .then((r) => r.json())
      .then((d) => {
        setGames(d.games);
        setTotal(d.total);
      })
      .catch(console.error);
  }, [applied]);

  async function loadMore() {
    const d = await fetch(`${API}/games?${toParams(applied, games.length)}`).then((r) => r.json());
    setGames((g) => [...g, ...d.games]);
  }

  // Clicking a game loads all its positions once; stepping is then local
  async function openGame(g) {
    const data = await fetch(`${API}/games/${g.id}/positions`).then((r) => r.json());
    setGame(g);
    setPositions(data);
    setStep(0);
  }

  // Left/right arrow keys step through the game
  const last = positions.length - 1;
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === "INPUT") return; // don't step while using a form field
      if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, last));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  return (
    <div className="app">
      <Filters
        draft={draft}
        setDraft={setDraft}
        players={allPlayers}
        onApply={() => setApplied(draft)}
        onReset={() => {
          setDraft(EMPTY);
          setApplied(EMPTY);
        }}
      />

      <aside className="sidebar">
        <div className="count-bar">{total.toLocaleString()} games</div>
        <ul className="game-list">
          {games.map((g) => (
            <li key={g.id}>
              <button
                className={game?.id === g.id ? "game active" : "game"}
                onClick={() => openGame(g)}
              >
                <strong>{g.white}</strong> vs <strong>{g.black}</strong>
                <span className="meta">
                  {g.result} · {g.date?.slice(0, 4)} · {g.event} · {g.eco}
                </span>
              </button>
            </li>
          ))}
          {games.length < total && (
            <li>
              <button className="more" onClick={loadMore}>
                Load more ({games.length} of {total})
              </button>
            </li>
          )}
        </ul>
      </aside>

      <main className="viewer">
        {!game ? (
          <p className="hint">Pick a game from the list.</p>
        ) : (
          <>
            <h2>
              {game.white} vs {game.black} ({game.result})
            </h2>

            {/* board_state is a FEN string; the board library draws it */}
            <Chessboard
              position={positions[step].board_state}
              arePiecesDraggable={false}
              boardWidth={480}
            />

            <div className="controls">
              <button onClick={() => setStep(0)} disabled={step === 0}>⏮</button>
              <button onClick={() => setStep(step - 1)} disabled={step === 0}>◀</button>
              <span>{step} / {last}</span>
              <button onClick={() => setStep(step + 1)} disabled={step === last}>▶</button>
              <button onClick={() => setStep(last)} disabled={step === last}>⏭</button>
            </div>

            {/* positions[i].move is the move played FROM position i,
                so clicking it shows position i + 1 */}
            <div className="moves">
              {positions.slice(0, -1).map((p, i) => (
                <span key={i}>
                  {i % 2 === 0 && <span className="num">{i / 2 + 1}.</span>}
                  <button
                    className={step === i + 1 ? "move active" : "move"}
                    onClick={() => setStep(i + 1)}
                  >
                    {p.move}
                  </button>
                </span>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
