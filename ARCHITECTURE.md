# How Forward Deployed works

This guide follows the code the way a request travels: from a click in the browser, through the API, into Postgres and back. Read it with the files open beside it.

## The three parts

```
 BROWSER (Dining Room)              SERVER (Waiter + Kitchen)              DATABASE (Pantry)
 frontend/  React + Vite            backend/  Python + FastAPI             Neon Postgres
 Vercel in production               Render in production                   Neon in production
 localhost:5173 on your laptop      localhost:8000 on your laptop          always in the cloud

 scenes/*.jsx ── api.js ──HTTP/JSON──▶ app/main.py ── app/game.py ──SQL──▶ tables in schema.sql
                                         app/auth.py    app/db.py
```

- The **frontend** only draws screens and sends HTTP requests. It never sees the database password.
- The **backend** checks who you are, validates the request, runs the game rules, and talks to the database.
- The **database** stores everything: players, calls, quests, codex cards and events. Restarting the servers loses nothing.

## The repository, file by file

```
fde-quest/
├── README.md               What it is, the API table, run & deploy steps
├── ARCHITECTURE.md         This file
├── render.yaml             Render's settings for the backend (build/start commands, env var names)
├── .vscode/                One-click "Start Forward Deployed" task for VS Code
│
├── backend/                ── THE SERVER (Python 3.13) ──
│   ├── .env                Your secrets: DATABASE_URL, JWT_SECRET, CORS_ORIGINS (never committed)
│   ├── requirements.txt    Python libraries: fastapi, uvicorn, psycopg, PyJWT, python-dotenv
│   ├── schema.sql          CREATE TABLE statements for every table
│   ├── seed.py             Creates the tables, then copies content/*.json into them
│   ├── content/*.json      All the words in the game: regions, quests, badges, codex, duel, field notes
│   └── app/
│       ├── main.py         Every API endpoint (the "doors"): /calls, /auth, /me, /world, /codex, /duel…
│       ├── auth.py         Password hashing, login tokens, "who is calling?" check
│       ├── game.py         Game rules: XP, levels, quests, badges, codex unlocks, events
│       └── db.py           Connection pool to Neon + small query helpers
│
└── frontend/               ── THE WEBSITE (React) ──
    ├── index.html          The single HTML page; React draws everything inside <div id="root">
    ├── .env.local          VITE_API_URL: where the backend lives
    ├── vercel.json         Tells Vercel to serve index.html for every URL
    └── src/
        ├── main.jsx        Entry point: mounts <App /> into the page
        ├── App.jsx         The router: which URL shows which scene, and the login/intro guards
        ├── api.js          The one function that talks to the backend (adds the token, handles errors)
        ├── game.jsx        Shared player state, the 4-second event poll, toasts and celebrations
        ├── sound.js        Retro sound effects made with the browser's WebAudio
        ├── sprites.jsx     Pixel art drawn from text grids
        ├── styles.css      The whole look: pixel boxes, HUD, map, town, duel…
        ├── components/     Reusable pieces: DialogBox (typewriter text), Hud (top bar)
        └── scenes/         One file per screen: Title, Login, Intro, WorldMap, StackTown,
                            Duel, Codex, Radio, Card
```

## What happens when you start the app

**Backend** (`uvicorn app.main:app`):
1. Python imports `app/main.py`. That imports `db.py`, which reads `backend/.env` and prepares (but doesn't open) a connection pool to Neon.
2. FastAPI runs `lifespan()`, which opens the pool. From now on every endpoint borrows a connection from it.
3. Uvicorn listens on port 8000. `--reload` restarts it whenever you save a `.py` file.

**Frontend** (`npm run dev`):
1. Vite serves `index.html`, which loads `src/main.jsx`.
2. `main.jsx` renders `<App />`.
3. `App.jsx` wraps everything in `<GameProvider>` (from `game.jsx`). It checks for a saved token in localStorage and, if there is one, calls `GET /me` to load your player.
4. The router picks a scene from the URL.

## The route guards (App.jsx)

```
/            Title      public
/login       Login      public
/radio       Radio      public (anyone can see the call log; logged-in players also see their quest)
/intro       Intro      needs login
/map /town/stack-town /duel /codex /card     need login AND a finished intro
```

`InGame` is the guard. No player → go to `/login`. Player hasn't finished the intro → go to `/intro`. Otherwise show the HUD and the scene.

## Flow 1: New Game (register)

```
Login.jsx           POST /auth/register {username, password, display_name}
  └─ api.js         fetch(VITE_API_URL + path), JSON body
main.py register()  ├─ Pydantic checks the fields (bad → 400)
                    ├─ auth.hash_password()  scrypt hash, never the plain password
                    ├─ auth.new_field_key()  "fdk_…" for the curl quest
                    ├─ INSERT INTO players …  (username taken → 409)
                    └─ returns { token }     a signed JWT that is valid for 7 days
Login.jsx           setToken(token) → localStorage, refreshMe() → GET /me → navigate('/intro')
```

Every later request sends `Authorization: Bearer <token>`. In `auth.py`, `current_player()` checks the signature, loads the player, and returns 401 if anything is wrong. In `api.js`, a 401 clears the token and sends you back to login.

## Flow 2: The opening scene

`Intro.jsx` is pure frontend: Professor Rev's lines go through `DialogBox`, then the Field Kit cards and Echo hatching. At the end it calls `POST /me/intro`:

```
main.py finish_intro()  UPDATE players SET intro_done = true
                        game.complete_quest(conn, player, "meet-professor")
```

## Flow 3: complete_quest, the heart of the game (game.py)

Every reward goes through this function, so the rules live in one place on the server:

```
complete_quest(conn, player_id, quest_slug)
 ├─ INSERT INTO player_quests … ON CONFLICT DO NOTHING
 │     already done? stop here, so nothing is ever rewarded twice
 ├─ add_xp(xp_reward)
 │     UPDATE players SET xp = xp + …
 │     _event('xp')             ← "+150 XP" toast
 │     level changed? _event('level_up')   (the browser decides if Echo evolves)
 ├─ unlock_codex() for every card whose unlock_rule = 'quest:<slug>'
 │     _event('codex')          ← "New Codex card" toast
 └─ _check_region_badge()
       every quest in the region done? award the badge + bonus XP, _event('badge')
```

Events are rows in `player_events` with `seen = false`. They are how the server tells the browser "something good happened".

## Flow 4: How rewards appear on screen (the event poll)

```
game.jsx  every 4 seconds (and right after you do something):
          GET /me/events
main.py   UPDATE player_events SET seen = true WHERE … RETURNING *   (each event is delivered once)
game.jsx  for each event:
            xp / codex      → toast in the corner + sound
            level_up / badge → queued full-screen Celebration
            level_up that reaches Lv3 or Lv5 → also queues Echo's evolution
          refreshMe() → HUD XP bar and level update
```

This is why the curl quest feels live. Your terminal talks to the backend, not the browser, so the browser learns about the reward on its next poll.

## Flow 5: Visiting a Stack Town building

```
StackTown.jsx  click "Kitchen" → walkTo() animates your sprite → DialogBox shows Chef Kiran's 4 lines
               when the dialog ends → POST /codex/backend/visit
main.py visit()  unlock_codex("backend")            (unknown slug → 404)
                 game.check_tour()                   all 4 'visit' cards unlocked?
                    └─ complete_quest("restaurant-tour")
StackTown.jsx  pullEvents() → toasts appear
```

The Radio Tower, Duel Arena, Notice Board and Library are "extras": they navigate to another scene or open a panel. The Library only links out to the Voice AI primer; it doesn't call the API.

## Flow 6: The P1 call log (curl → Field Radio)

This is the official P1 path:

```
YOUR TERMINAL  curl -X POST /calls -H "x-api-key: fdk_…" -d '{"caller":"Asha","summary":"Wants a loan"}'
main.py create_call()
   ├─ Pydantic: caller and summary present? (missing → 400, thanks to the custom handler)
   ├─ x-api-key given? look up the player by field_key (wrong → 401)
   ├─ INSERT INTO calls (caller, summary, player_id) RETURNING …
   ├─ player known? complete_quest("first-transmission")
   └─ 201 Created + the new row as JSON

Radio.jsx      every 4 seconds: GET /calls
main.py        SELECT … FROM calls LEFT JOIN players … ORDER BY created_at DESC LIMIT 100
Radio.jsx      new id at the top? flash "INCOMING!" and show the row
```

Without `x-api-key` the call is still saved. That's the plain P1 behaviour: a curl POST adds a row that shows up on the React page.

## Flow 7: The Status Code Duel

```
Duel.jsx  GET /duel/questions          6 random questions, without answers (so you can't peek)
          each move → POST /duel/check  server says right/wrong + explanation
          the end   → POST /duel/finish with all 6 answers
main.py   re-scores all 6 on the server; 4+ correct → complete_quest("status-code-duel")
```

The final score is computed on the server, so editing the page in DevTools can't fake a win.

## Flow 8: Codex, World Map, FDE Card

These are read-only screens:
- `GET /world` returns the regions with their quests (done or not), badge and field notes. Used by `WorldMap.jsx` and `StackTown.jsx`.
- `GET /codex` returns every card. For locked cards the text is set to null on the server.
- `GET /me` and `GET /leaderboard` power `Card.jsx`.

## Content: JSON → database → screen

```
backend/content/field_notes.json  ──seed.py──▶  field_notes table  ──GET /world──▶  Notice Board
```

Words live in JSON so you can edit them without touching code. `seed.py` upserts by `slug`: it updates rows that exist, adds new ones, and deletes rows you removed from the JSON. Player progress is untouched. **After editing content, run `seed.py` and refresh the page. You don't need to restart the servers.**

## Where each ground rule is enforced

| Rule | Where |
|---|---|
| Secrets only in `.env` | `db.py` and `auth.py` read `os.environ`; `.gitignore` excludes `.env` |
| The frontend never touches the database | Only `backend/app/db.py` has the connection string |
| Passwords are never stored | `auth.hash_password` (scrypt + salt) |
| Rewards can't be faked | `game.complete_quest` is only called from the server |
| Only your site can call the API from a browser | CORS in `main.py`, from `CORS_ORIGINS` |

## All API endpoints

| Method & path | Auth | What it does |
|---|---|---|
| `GET /health` | none | Is the server (and database) awake? |
| `GET /calls` | none | **P1:** all calls, newest first |
| `POST /calls` | optional `x-api-key` | **P1:** add a call. With your Field Key it's credited to you (curl quest) |
| `POST /auth/register`, `POST /auth/login` | none | Returns a token |
| `GET /me`, `POST /me/intro`, `GET /me/events` | Bearer token | Player profile, finish the intro, new rewards to animate |
| `GET /world`, `GET /codex`, `POST /codex/{slug}/visit` | Bearer token | Regions and quests, Codex cards, visiting a building |
| `GET /duel/questions`, `POST /duel/check`, `POST /duel/finish` | Bearer token | The Status Code Duel |
| `GET /leaderboard` | Bearer token | Top 10 players |
