"""Create the tables and load the game content from content/*.json.

Run it any time you change the content:   .venv/bin/python seed.py
It upserts (insert, or update if it already exists), so player progress is never wiped.
"""
import json
from pathlib import Path

import psycopg
from dotenv import load_dotenv
import os

load_dotenv()
HERE = Path(__file__).parent
CONTENT = HERE / "content"

# table name → (json file, column used to detect "already exists")
TABLES = [
    ("regions", "regions.json"),
    ("badges", "badges.json"),
    ("quests", "quests.json"),
    ("codex_entries", "codex.json"),
    ("duel_questions", "duel.json"),
    ("field_notes", "field_notes.json"),
]


def upsert(conn, table: str, rows: list[dict]) -> None:
    cols = list(rows[0].keys())
    updates = ", ".join(f"{c} = EXCLUDED.{c}" for c in cols if c != "slug")
    sql = (
        f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) "
        f"ON CONFLICT (slug) DO UPDATE SET {updates}"
    )
    for row in rows:
        conn.execute(sql, [row[c] for c in cols])
    # Remove content that was deleted from the JSON file.
    conn.execute(f"DELETE FROM {table} WHERE NOT (slug = ANY(%s))", ([r["slug"] for r in rows],))


def main() -> None:
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        conn.execute((HERE / "schema.sql").read_text())
        for table, file in TABLES:
            rows = json.loads((CONTENT / file).read_text())
            upsert(conn, table, rows)
            print(f"  {table:<15} {len(rows)} rows")
    print("Seeded.")


if __name__ == "__main__":
    main()
