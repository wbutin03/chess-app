import os
from pathlib import Path
from typing import Literal

import psycopg
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row

# Load the .env that sits in the project root (one folder above backend/)
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DB_URL = (
    f"postgresql://{os.environ['POSTGRES_USER']}:{os.environ['POSTGRES_PASSWORD']}"
    f"@{os.getenv('POSTGRES_HOST', 'localhost')}:{os.getenv('POSTGRES_PORT', '5432')}"
    f"/{os.environ['POSTGRES_DB']}"
)

app = FastAPI(title="Learn From Pros API")

# Which websites may call this API from a browser (set in .env)
ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_methods=["GET"],
    allow_headers=["*"],
)


def query(sql, params=()):
    """Open a connection, run one query, return rows as dicts."""
    with psycopg.connect(DB_URL, row_factory=dict_row) as conn:
        return conn.execute(sql, params).fetchall()


# The year is the first 4 digits of the text date ("1955.??.??" -> 1955)
YEAR = "substring(date from '^[0-9]{4}')"


@app.get("/")
def health():
    return {"status": "ok"}


@app.get("/games")
def list_games(
    player: list[str] = Query(default=[]),    # ?player=A&player=B
    color: Literal["any", "white", "black"] = "any",
    result: list[str] = Query(default=[]),    # "1-0", "0-1", "1/2-1/2"
    eco: list[str] = Query(default=[]),       # prefixes: "B9" matches B90-B99
    year_from: int | None = None,
    year_to: int | None = None,
    limit: int = Query(50, le=200),
    offset: int = 0,
):
    """Games matching ALL the filters given. Returns the page plus the total count."""
    # Each filter adds one condition. Values always go in params (never into the
    # SQL text), which keeps this safe from SQL injection.
    where, params = [], []

    if player:
        if color == "white":
            where.append("white = ANY(%s)")
            params.append(player)
        elif color == "black":
            where.append("black = ANY(%s)")
            params.append(player)
        else:  # either side
            where.append("(white = ANY(%s) OR black = ANY(%s))")
            params += [player, player]

    if result:
        where.append("result = ANY(%s)")
        params.append(result)

    if eco:
        where.append("(" + " OR ".join(["eco ILIKE %s"] * len(eco)) + ")")
        params += [f"{e}%" for e in eco]

    if year_from is not None:
        where.append(f"{YEAR}::int >= %s")
        params.append(year_from)
    if year_to is not None:
        where.append(f"{YEAR}::int <= %s")
        params.append(year_to)

    clause = ("WHERE " + " AND ".join(where)) if where else ""

    total = query(f"SELECT COUNT(*) AS n FROM games {clause}", params)[0]["n"]
    games = query(
        f"""
        SELECT id, event, site, date, round, white, black,
               white_elo, black_elo, result, eco
        FROM games {clause}
        ORDER BY {YEAR} NULLS LAST, id
        LIMIT %s OFFSET %s
        """,
        params + [limit, offset],
    )
    return {"total": total, "games": games}


@app.get("/games/{game_id}")
def get_game(game_id: int):
    """One full game, including the moves."""
    rows = query("SELECT * FROM games WHERE id = %s", (game_id,))
    if not rows:
        raise HTTPException(status_code=404, detail="Game not found")
    return rows[0]


@app.get("/games/{game_id}/positions")
def get_positions(game_id: int):
    """Every position in one game, in order. The frontend steps through these locally."""
    rows = query(
        """
        SELECT move_num, board_state, board_key, move
        FROM positions
        WHERE game_id = %s
        ORDER BY move_num
        """,
        (game_id,),
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Game not found")
    return rows


@app.get("/players")
def list_players():
    """Every player name with their game count, most games first (feeds the filter list)."""
    return query("""
        SELECT name, COUNT(*) AS games
        FROM (SELECT white AS name FROM games
              UNION ALL
              SELECT black FROM games) AS all_players
        WHERE name IS NOT NULL
        GROUP BY name
        ORDER BY games DESC, name
    """)
