"""Forward Deployed: the API (the Waiter). Every door the frontend and curl can knock on is here.

Run locally:  .venv/bin/uvicorn app.main:app --reload --port 8000
Docs:         http://localhost:8000/docs  (FastAPI writes them for you)
"""
import os
import re
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from . import game
from .auth import current_player, hash_password, make_token, new_field_key, verify_password
from .db import pool, query, query_one, transaction


@asynccontextmanager
async def lifespan(app: FastAPI):
    pool.open()  # connect to Postgres when the server starts
    yield
    pool.close()


app = FastAPI(title="Forward Deployed API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    # Which websites may call this API from a browser (your Vercel URL + localhost).
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def bad_request(request: Request, exc: RequestValidationError):
    """FastAPI says 422 for invalid bodies; we use 400 Bad Request, like the training slides."""
    problems = [f"{'.'.join(str(p) for p in e['loc'][1:]) or 'body'}: {e['msg']}" for e in exc.errors()]
    return JSONResponse(status_code=400, content={"detail": "Bad Request. " + "; ".join(problems)})


# ─── Request bodies (what each door accepts) ─────────────────────────────────

class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=20)
    password: str = Field(min_length=6, max_length=72)
    display_name: str = Field(min_length=1, max_length=16)

    @field_validator("username")
    @classmethod
    def simple_username(cls, v: str) -> str:
        if not re.fullmatch(r"[a-zA-Z0-9_]+", v):
            raise ValueError("letters, numbers and _ only")
        return v.lower()


class LoginIn(BaseModel):
    username: str
    password: str


class CallIn(BaseModel):
    caller: str = Field(min_length=1, max_length=80)
    summary: str = Field(min_length=1, max_length=500)


class DuelAnswer(BaseModel):
    slug: str
    code: int


class DuelFinish(BaseModel):
    answers: list[DuelAnswer]


# ─── Health ─────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    query_one("SELECT 1 AS ok")  # also wakes the database up
    return {"status": "ok"}


# ─── P1: calls (the Field Radio) ─────────────────────────────────────────────

@app.get("/calls")
def list_calls():
    """GET /calls: every call, newest first."""
    return query(
        "SELECT c.id, c.caller, c.summary, c.created_at, p.display_name AS sent_by "
        "FROM calls c LEFT JOIN players p ON p.id = c.player_id "
        "ORDER BY c.created_at DESC LIMIT 100"
    )


@app.post("/calls", status_code=201)
def create_call(body: CallIn, x_api_key: str | None = Header(default=None)):
    """POST /calls: save a new call.

    The x-api-key header is optional. Without it the call is saved anonymously.
    With your Field Key, the call is credited to you and completes the First Transmission quest.
    With a wrong key, you get 401.
    """
    player = None
    if x_api_key is not None:
        player = query_one("SELECT id, display_name FROM players WHERE field_key = %s", (x_api_key,))
        if not player:
            raise HTTPException(401, "Unauthorized. That Field Key isn't valid. Copy it again from the Field Radio.")

    with transaction() as conn:
        row = conn.execute(
            "INSERT INTO calls (caller, summary, player_id) VALUES (%s, %s, %s) "
            "RETURNING id, caller, summary, created_at",
            (body.caller, body.summary, player["id"] if player else None),
        ).fetchone()
        if player:
            game.complete_quest(conn, player["id"], "first-transmission")

    row["sent_by"] = player["display_name"] if player else None
    return row


# ─── Accounts ───────────────────────────────────────────────────────────────

@app.post("/auth/register", status_code=201)
def register(body: RegisterIn):
    if query_one("SELECT 1 FROM players WHERE username = %s", (body.username,)):
        raise HTTPException(409, "That username is taken.")
    player = query_one(
        "INSERT INTO players (username, display_name, password_hash, field_key) "
        "VALUES (%s, %s, %s, %s) RETURNING id",
        (body.username, body.display_name.strip(), hash_password(body.password), new_field_key()),
    )
    return {"token": make_token(player["id"])}


@app.post("/auth/login")
def login(body: LoginIn):
    player = query_one("SELECT id, password_hash FROM players WHERE username = %s", (body.username.lower(),))
    if not player or not verify_password(body.password, player["password_hash"]):
        raise HTTPException(401, "Wrong username or password.")
    return {"token": make_token(player["id"])}


# ─── The player ─────────────────────────────────────────────────────────────

@app.get("/me")
def me(player: dict = Depends(current_player)):
    pid = player["id"]
    quests = [r["quest_slug"] for r in query("SELECT quest_slug FROM player_quests WHERE player_id = %s", (pid,))]
    badges = query(
        "SELECT b.slug, b.name, b.description, b.region_slug, pb.earned_at FROM player_badges pb "
        "JOIN badges b ON b.slug = pb.badge_slug WHERE pb.player_id = %s ORDER BY pb.earned_at",
        (pid,),
    )
    codex = query_one("SELECT count(*) AS n FROM player_codex WHERE player_id = %s", (pid,))["n"]
    codex_total = query_one("SELECT count(*) AS n FROM codex_entries")["n"]
    return {
        "id": pid,
        "username": player["username"],
        "display_name": player["display_name"],
        "field_key": player["field_key"],
        "intro_done": player["intro_done"],
        "level": game.level_info(player["xp"]),
        "quests_done": quests,
        "badges": badges,
        "codex_unlocked": codex,
        "codex_total": codex_total,
    }


@app.post("/me/intro")
def finish_intro(player: dict = Depends(current_player)):
    with transaction() as conn:
        conn.execute("UPDATE players SET intro_done = TRUE WHERE id = %s", (player["id"],))
        game.complete_quest(conn, player["id"], "meet-professor")
    return {"ok": True}


@app.get("/me/events")
def my_events(player: dict = Depends(current_player)):
    """New rewards since the last check. The frontend turns these into animations."""
    rows = query(
        "UPDATE player_events SET seen = TRUE WHERE player_id = %s AND NOT seen "
        "RETURNING id, kind, payload",
        (player["id"],),
    )
    return sorted(rows, key=lambda r: r["id"])


# ─── The world ──────────────────────────────────────────────────────────────

@app.get("/world")
def world(player: dict = Depends(current_player)):
    """Every region, with its quests, badge and notes, plus this player's progress."""
    pid = player["id"]
    regions = query("SELECT * FROM regions ORDER BY order_idx")
    quests = query(
        "SELECT q.*, (pq.player_id IS NOT NULL) AS done FROM quests q "
        "LEFT JOIN player_quests pq ON pq.quest_slug = q.slug AND pq.player_id = %s ORDER BY q.order_idx",
        (pid,),
    )
    badges = query(
        "SELECT b.*, (pb.player_id IS NOT NULL) AS earned FROM badges b "
        "LEFT JOIN player_badges pb ON pb.badge_slug = b.slug AND pb.player_id = %s",
        (pid,),
    )
    notes = query("SELECT * FROM field_notes ORDER BY slug")
    for r in regions:
        r["quests"] = [q for q in quests if q["region_slug"] == r["slug"]]
        r["badge"] = next((b for b in badges if b["region_slug"] == r["slug"]), None)
        r["field_notes"] = [n for n in notes if n["region_slug"] == r["slug"]]
    return regions


@app.get("/leaderboard")
def leaderboard(player: dict = Depends(current_player)):
    rows = query(
        "SELECT p.display_name, p.xp, (SELECT count(*) FROM player_badges pb WHERE pb.player_id = p.id) AS badges "
        "FROM players p ORDER BY p.xp DESC, p.created_at LIMIT 10"
    )
    for r in rows:
        r["title"] = game.level_info(r["xp"])["title"]
    return rows


# ─── Codex ──────────────────────────────────────────────────────────────────

@app.get("/codex")
def codex(player: dict = Depends(current_player)):
    """All Codex cards. Locked ones keep their secrets until you unlock them."""
    rows = query(
        "SELECT c.*, (pc.player_id IS NOT NULL) AS unlocked FROM codex_entries c "
        "LEFT JOIN player_codex pc ON pc.entry_slug = c.slug AND pc.player_id = %s ORDER BY c.order_idx",
        (player["id"],),
    )
    for r in rows:
        if not r["unlocked"]:
            r.update(analogy=None, body=None, link_label=None, link_url=None)
    return rows


@app.post("/codex/{slug}/visit")
def visit(slug: str, player: dict = Depends(current_player)):
    """Opening a building in town unlocks its Codex card."""
    entry = query_one("SELECT * FROM codex_entries WHERE slug = %s", (slug,))
    if not entry or entry["unlock_rule"] != "visit":
        raise HTTPException(404, "Nothing to discover here.")
    with transaction() as conn:
        game.unlock_codex(conn, player["id"], slug)
        game.check_tour(conn, player["id"], entry["region_slug"])
    return {"ok": True}


# ─── Status Code Duel ───────────────────────────────────────────────────────

DUEL_ROUNDS = 6
DUEL_MIN_CORRECT = 4  # you have 3 hearts, so 3 wrong answers loses


@app.get("/duel/questions")
def duel_questions(player: dict = Depends(current_player)):
    """Six random requests. The answers stay on the server."""
    return query(
        "SELECT slug, request, situation FROM duel_questions ORDER BY random() LIMIT %s", (DUEL_ROUNDS,)
    )


@app.post("/duel/check")
def duel_check(body: DuelAnswer, player: dict = Depends(current_player)):
    q = query_one("SELECT answer, explanation FROM duel_questions WHERE slug = %s", (body.slug,))
    if not q:
        raise HTTPException(404, "Unknown question.")
    return {"correct": body.code == q["answer"], "answer": q["answer"], "explanation": q["explanation"]}


@app.post("/duel/finish")
def duel_finish(body: DuelFinish, player: dict = Depends(current_player)):
    """The server re-scores every answer itself, so nobody can fake a win from the browser."""
    slugs = {a.slug for a in body.answers}
    if len(slugs) != DUEL_ROUNDS or len(body.answers) != DUEL_ROUNDS:
        raise HTTPException(400, f"Bad Request. A duel has exactly {DUEL_ROUNDS} different rounds.")
    answers = {r["slug"]: r["answer"] for r in query(
        "SELECT slug, answer FROM duel_questions WHERE slug = ANY(%s)", (list(slugs),)
    )}
    correct = sum(1 for a in body.answers if answers.get(a.slug) == a.code)
    won = correct >= DUEL_MIN_CORRECT
    if won:
        with transaction() as conn:
            game.complete_quest(conn, player["id"], "status-code-duel")
    return {"won": won, "correct": correct, "rounds": DUEL_ROUNDS}
