"""Game rules: XP, levels, quests, badges and Codex unlocks.

Every reward goes through this file, so the rules live in one place.
Each reward also writes a row to player_events; the frontend polls those
to play the "+150 XP" / "LEVEL UP!" / "BADGE EARNED" animations.
"""
import json

# (XP needed, title). A player's level is the last row whose XP they've reached.
LEVELS = [
    (0, "Intern"),
    (100, "Trainee FDE"),
    (300, "Junior FDE"),
    (600, "Field Engineer"),
    (1000, "Forward Deployed"),
    (1500, "FDE Pro"),
    (2500, "FDE Legend"),
]


def level_info(xp: int) -> dict:
    """Turn raw XP into level number, title, and progress toward the next level."""
    idx = max(i for i, (need, _) in enumerate(LEVELS) if xp >= need)
    floor = LEVELS[idx][0]
    nxt = LEVELS[idx + 1][0] if idx + 1 < len(LEVELS) else None
    return {
        "level": idx + 1,
        "title": LEVELS[idx][1],
        "xp": xp,
        "level_floor": floor,
        "next_level_xp": nxt,
    }


def _event(conn, player_id: int, kind: str, payload: dict) -> None:
    conn.execute(
        "INSERT INTO player_events (player_id, kind, payload) VALUES (%s, %s, %s::jsonb)",
        (player_id, kind, json.dumps(payload)),
    )


def add_xp(conn, player_id: int, amount: int, reason: str) -> None:
    before = conn.execute("SELECT xp FROM players WHERE id = %s", (player_id,)).fetchone()["xp"]
    conn.execute("UPDATE players SET xp = xp + %s WHERE id = %s", (amount, player_id))
    _event(conn, player_id, "xp", {"amount": amount, "reason": reason})
    old, new = level_info(before), level_info(before + amount)
    if new["level"] > old["level"]:
        _event(conn, player_id, "level_up", {"level": new["level"], "title": new["title"]})


def unlock_codex(conn, player_id: int, entry_slug: str) -> bool:
    """Returns True if this was a new unlock."""
    row = conn.execute(
        "INSERT INTO player_codex (player_id, entry_slug) VALUES (%s, %s) "
        "ON CONFLICT DO NOTHING RETURNING entry_slug",
        (player_id, entry_slug),
    ).fetchone()
    if row:
        title = conn.execute("SELECT title FROM codex_entries WHERE slug = %s", (entry_slug,)).fetchone()["title"]
        _event(conn, player_id, "codex", {"slug": entry_slug, "title": title})
        return True
    return False


def complete_quest(conn, player_id: int, quest_slug: str) -> bool:
    """Mark a quest done (only once), give its XP, unlock its Codex cards, and check for the region badge."""
    done = conn.execute(
        "INSERT INTO player_quests (player_id, quest_slug) VALUES (%s, %s) "
        "ON CONFLICT DO NOTHING RETURNING quest_slug",
        (player_id, quest_slug),
    ).fetchone()
    if not done:
        return False  # already completed earlier: no double XP

    quest = conn.execute("SELECT * FROM quests WHERE slug = %s", (quest_slug,)).fetchone()
    add_xp(conn, player_id, quest["xp_reward"], f"Quest: {quest['title']}")

    for entry in conn.execute(
        "SELECT slug FROM codex_entries WHERE unlock_rule = %s ORDER BY order_idx", (f"quest:{quest_slug}",)
    ).fetchall():
        unlock_codex(conn, player_id, entry["slug"])

    _check_region_badge(conn, player_id, quest["region_slug"])
    return True


def _check_region_badge(conn, player_id: int, region_slug: str) -> None:
    """All quests in a region done → award that region's badge."""
    remaining = conn.execute(
        "SELECT count(*) AS n FROM quests q WHERE q.region_slug = %s AND NOT EXISTS "
        "(SELECT 1 FROM player_quests pq WHERE pq.player_id = %s AND pq.quest_slug = q.slug)",
        (region_slug, player_id),
    ).fetchone()["n"]
    if remaining:
        return
    badge = conn.execute("SELECT * FROM badges WHERE region_slug = %s", (region_slug,)).fetchone()
    if not badge:
        return
    got = conn.execute(
        "INSERT INTO player_badges (player_id, badge_slug) VALUES (%s, %s) "
        "ON CONFLICT DO NOTHING RETURNING badge_slug",
        (player_id, badge["slug"]),
    ).fetchone()
    if got:
        _event(conn, player_id, "badge", {"slug": badge["slug"], "name": badge["name"]})
        if badge["xp_bonus"]:
            add_xp(conn, player_id, badge["xp_bonus"], f"Badge: {badge['name']}")


def check_tour(conn, player_id: int, region_slug: str) -> None:
    """The tour quest finishes once every 'visit' Codex card in the region is unlocked."""
    left = conn.execute(
        "SELECT count(*) AS n FROM codex_entries c WHERE c.region_slug = %s AND c.unlock_rule = 'visit' "
        "AND NOT EXISTS (SELECT 1 FROM player_codex pc WHERE pc.player_id = %s AND pc.entry_slug = c.slug)",
        (region_slug, player_id),
    ).fetchone()["n"]
    if left == 0:
        tour = conn.execute(
            "SELECT slug FROM quests WHERE region_slug = %s AND kind = 'tour'", (region_slug,)
        ).fetchone()
        if tour:
            complete_quest(conn, player_id, tour["slug"])
