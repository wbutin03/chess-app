import io
import os
from pathlib import Path

import chess.pgn
import psycopg
from dotenv import load_dotenv

# Same connection setup as API: read credentials from .env
load_dotenv(Path(__file__).resolve().parent.parent / ".env")
DB_URL = (
    f"postgresql://{os.environ['POSTGRES_USER']}:{os.environ['POSTGRES_PASSWORD']}"
    f"@{os.getenv('POSTGRES_HOST', 'localhost')}:{os.getenv('POSTGRES_PORT', '5432')}"
    f"/{os.environ['POSTGRES_DB']}"
)


def fen_key(board):
    # FEN minus move counters. Lets the same position match across games
    return " ".join(board.fen().split()[:4])


def positions_for(game_id, moves_text):
    """Replay one game, yielding one row per position."""
    game = chess.pgn.read_game(io.StringIO(moves_text))
    if game is None:  # empty or unreadable move text
        return

    board = game.board()  # starts at the standard opening position
    ply = 0               # ply = half-move number (0 = start, 1 = after white's move...)

    for move in game.mainline_moves():
        # Row = the board BEFORE the move, plus the move the pro played from it
        yield (game_id, ply, board.fen(), fen_key(board), board.san(move))
        board.push(move)
        ply += 1

    # Final position: nobody moves from here, so move_san is NULL
    yield (game_id, ply, board.fen(), fen_key(board), None)


with psycopg.connect(DB_URL) as conn:
    # Start fresh each run so the script is safe to re-run
    conn.execute("DROP TABLE IF EXISTS positions")
    conn.execute("""
        CREATE TABLE positions (
            id          BIGSERIAL PRIMARY KEY,
            game_id     INT REFERENCES games(id) ON DELETE CASCADE,
            move_num    INT,
            board_state TEXT,
            board_key   TEXT,
            move        TEXT
        )
    """)

    games = conn.execute(
        "SELECT id, moves FROM games WHERE moves IS NOT NULL ORDER BY id"
    ).fetchall()
    print(f"Replaying {len(games)} games...")

    # COPY streams rows in bulk, far faster than inserting one at a time
    with conn.cursor() as cur:
        with cur.copy(
                    "COPY positions (game_id, move_num, board_state, board_key, move) FROM STDIN"
        ) as copy:
            for i, (game_id, moves) in enumerate(games, 1):
                for row in positions_for(game_id, moves):
                    copy.write_row(row)
                if i % 500 == 0:
                    print(f"  {i} games done")

    # Build indexes AFTER loading; it's faster than maintaining them during
    print("Creating indexes...")
    conn.execute("CREATE INDEX ON positions (board_key)")
    conn.execute("CREATE INDEX ON positions (game_id, move_num)")

total = psycopg.connect(DB_URL).execute("SELECT COUNT(*) FROM positions").fetchone()[0]
print(f"Done. {total} positions saved.")
