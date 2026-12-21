import { useEffect, useState } from "react";
import { Chessboard } from "react-chessboard";
import { API } from "./api";
import "./App.css";

export default function App() {
  const [query, setQuery] = useState("Fischer");   // what's typed in the search box
  const [player, setPlayer] = useState("Fischer"); // what was actually searched
  const [games, setGames] = useState([]);          // the game list
  const [game, setGame] = useState(null);          // the game currently open
  const [positions, setPositions] = useState([]);  // every position in that game
  const [step, setStep] = useState(0);             // which position we're showing

  // Load the game list whenever a search is submitted
  useEffect(() => {
    fetch(`${API}/games?player=${encodeURIComponent(player)}&limit=100`)
      .then((r) => r.json())
      .then(setGames);
  }, [player]);

  // Clicking a game loads ALL its positions once; stepping is then local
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
      if (e.target.tagName === "INPUT") return; // don't step while typing
      if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, last));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  return (
    <div className="app">
      {/* Left: search + game list */}
      <aside className="sidebar">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPlayer(query);
          }}
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a player..."
          />
        </form>
        <ul className="game-list">
          {games.map((g) => (
            <li key={g.id}>
              <button
                className={game?.id === g.id ? "game active" : "game"}
                onClick={() => openGame(g)}
              >
                <strong>{g.white}</strong> vs <strong>{g.black}</strong>
                <span className="meta">
                  {g.result} · {g.date?.slice(0, 4)} · {g.event}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Right: board, controls, move list */}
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
