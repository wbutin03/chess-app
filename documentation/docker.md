# Docker + Postgres Notes

## Steps

1. **Write `docker-compose.yml`.** A text recipe for the container: use the `postgres:16` image, set the user/password/database, map port 5432, and attach two storage links (a volume for the database files, a shared `data/` folder). 
2. **Start it.** `docker compose up -d` builds the container from the recipe. Check with `docker ps`.
3. **Write `pgn_to_csv.py`.** Postgres can't read PGN, so the script converts each game into a CSV row (headers plus moves) in `data/csv_games/`.
4. **Create the `games` table.** Open up psql with chessdb, create table schema.
5. **Import with `COPY`.** Use copy to read the CSV through the shared folder and store rows in its own files.
6. **Query it.** `SELECT COUNT(*) FROM games;` to confirm.

## How It Works

- **Image:** the downloaded blueprint. **Container:** a disposable running copy of it.
- **Compose file:** rebuilds an identical container every time.
- **Volume (`pgdata`):** holds the database files outside the container, so data survives `down`. Only `down -v` deletes it.
- **Shared folder (`./data`):** one Mac folder seen from both sides. The CSV stays a normal file on your Mac; the imported rows are a separate copy inside the volume.
- **Port 5432:** how your backend and GUI tools reach the database.

**Core idea:** containers are disposable; volumes keep the data.

## Shortcut: `chessdb`

```
echo "alias chessdb='docker exec -it chess-db psql -U chess -d chessdb'" >> ~/.zshrc
source ~/.zshrc
```

The saves an alias in zsh's startup file. Now `chessdb` then opens psql inside the running container, from any folder. You can add a query: `chessdb -c "SELECT COUNT(*) FROM games;"`.