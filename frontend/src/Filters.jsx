import { useState } from "react";

const RESULTS = [
  { value: "1-0", label: "White wins" },
  { value: "1/2-1/2", label: "Draw" },
  { value: "0-1", label: "Black wins" },
];
const COLORS = [
  { value: "any", label: "Either side" },
  { value: "white", label: "White" },
  { value: "black", label: "Black" },
];

// The filter panel. It edits `draft`; nothing is searched until Apply is clicked.
export default function Filters({ draft, setDraft, players, onApply, onReset }) {
  const [search, setSearch] = useState(""); // narrows the player checklist only

  const set = (field, value) => setDraft({ ...draft, [field]: value });
  // Add the value to a list field if missing, remove it if present
  const toggle = (field, value) =>
    set(
      field,
      draft[field].includes(value)
        ? draft[field].filter((v) => v !== value)
        : [...draft[field], value]
    );

  // Show at most 50 matches so the list stays light
  const matches = players
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    .slice(0, 50);

  return (
    <form
      className="filters"
      onSubmit={(e) => {
        e.preventDefault();
        onApply();
      }}
    >
      <h3>Players</h3>
      {draft.players.length > 0 && (
        <div className="chips">
          {draft.players.map((name) => (
            <button type="button" key={name} className="chip" onClick={() => toggle("players", name)}>
              {name} ✕
            </button>
          ))}
        </div>
      )}
      <input
        placeholder="Search players..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} // Enter shouldn't apply
      />
      <div className="checklist">
        {matches.map((p) => (
          <label key={p.name}>
            <input
              type="checkbox"
              checked={draft.players.includes(p.name)}
              onChange={() => toggle("players", p.name)}
            />
            {p.name} <span className="count">{p.games}</span>
          </label>
        ))}
      </div>

      <h3>Played as</h3>
      {COLORS.map((c) => (
        <label key={c.value}>
          <input
            type="radio"
            name="color"
            checked={draft.color === c.value}
            disabled={draft.players.length === 0} // only meaningful with players picked
            onChange={() => set("color", c.value)}
          />
          {c.label}
        </label>
      ))}

      <h3>Result</h3>
      {RESULTS.map((r) => (
        <label key={r.value}>
          <input
            type="checkbox"
            checked={draft.results.includes(r.value)}
            onChange={() => toggle("results", r.value)}
          />
          {r.label}
        </label>
      ))}

      <h3>Opening (ECO)</h3>
      <input
        placeholder="e.g. B9, E91, C"
        value={draft.eco}
        onChange={(e) => set("eco", e.target.value)}
      />

      <h3>Year</h3>
      <div className="years">
        <input
          type="number"
          placeholder="From"
          value={draft.yearFrom}
          onChange={(e) => set("yearFrom", e.target.value)}
        />
        <input
          type="number"
          placeholder="To"
          value={draft.yearTo}
          onChange={(e) => set("yearTo", e.target.value)}
        />
      </div>

      <div className="actions">
        <button type="submit" className="apply">Apply filters</button>
        <button type="button" onClick={onReset}>Reset</button>
      </div>
    </form>
  );
}
