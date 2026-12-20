import csv, glob, os, chess.pgn

in_dir = "data"
out_dir = os.path.join("data", "csv_games")
os.makedirs(out_dir, exist_ok=True)

cols = ["Event", "Site", "Date", "Round", "White", "Black",
        "WhiteElo", "BlackElo", "Result", "ECO"]

for src in sorted(glob.glob(os.path.join(in_dir, "*.pgn"))):
    name = os.path.splitext(os.path.basename(src))[0] + ".csv"
    dst = os.path.join(out_dir, name)

    with open(src, encoding="utf-8", errors="ignore") as pgn, \
         open(dst, "w", newline="", encoding="utf-8") as out:

        w = csv.writer(out)
        w.writerow([c.lower() for c in cols] + ["moves"])

        count = 0
        while (game := chess.pgn.read_game(pgn)):
            h = game.headers
            row = [h.get(c, "") for c in cols]
            row = ["" if v in ("?", "") else v for v in row]
            moves = game.board().variation_san(game.mainline_moves())
            w.writerow(row + [moves])
            count += 1

    print(f"{src} -> {dst} ({count} games)")