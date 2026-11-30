"""Database connection: the only file that knows how to reach the Pantry (Postgres on Neon)."""
import os
from contextlib import contextmanager
from pathlib import Path

from dotenv import load_dotenv
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

load_dotenv(Path(__file__).parent.parent / ".env")  # reads backend/.env on your laptop; on Render the values come from the dashboard

DATABASE_URL = os.environ["DATABASE_URL"]

# A pool keeps a few connections open so each request doesn't pay to reconnect.
# check_connection replaces connections Neon closed while the database was asleep.
pool = ConnectionPool(
    DATABASE_URL,
    min_size=1,
    max_size=5,
    open=False,
    kwargs={"autocommit": True, "row_factory": dict_row},  # rows come back as dicts
    check=ConnectionPool.check_connection,
)


def query(sql: str, params: tuple | dict | None = None) -> list[dict]:
    """Run a SELECT and return every row."""
    with pool.connection() as conn:
        return conn.execute(sql, params).fetchall()


def query_one(sql: str, params: tuple | dict | None = None) -> dict | None:
    """Run a query and return the first row, or None."""
    with pool.connection() as conn:
        return conn.execute(sql, params).fetchone()


@contextmanager
def transaction():
    """Several statements that must succeed or fail together."""
    with pool.connection() as conn:
        with conn.transaction():
            yield conn
