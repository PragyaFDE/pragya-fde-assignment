# Forward Deployed: P1 call log

A retro RPG about becoming a good FDE at RevRag, built on top of my **P1 call-log app**.

| Part | What | Where it runs |
|---|---|---|
| Database | Postgres table `calls` (plus the game tables) | Neon |
| Backend | Python API (FastAPI) with `GET /calls` and `POST /calls` | Render: `API_URL_HERE` |
| Frontend | React page that lists the calls (the **Field Radio**) | Vercel: `WEB_URL_HERE/radio` |

## P1 check: a curl POST shows up on the page

```bash
curl -X POST API_URL_HERE/calls \
  -H "Content-Type: application/json" \
  -d '{"caller": "Asha", "summary": "Wants a loan"}'
```

Reply: `201 Created` with the new row. Open `WEB_URL_HERE/radio` and the call appears within 4 seconds.

- List all calls: `curl API_URL_HERE/calls`
- Missing a field gives `400`. A wrong `x-api-key` gives `401`.
- Interactive API docs: `API_URL_HERE/docs`

## Run it on your laptop

You need Python 3.13 and Node.js 20+.

**First time only**

```bash
cd backend
python3.13 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env              # paste your Neon DATABASE_URL and any long JWT_SECRET
.venv/bin/python seed.py          # creates the tables and loads the game content
cd ../frontend
npm install
cp .env.example .env.local        # VITE_API_URL=http://localhost:8000
```

**Every time** (two terminals)

```bash
cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000
```

```bash
cd frontend && npm run dev
```

Open http://localhost:5173. In VS Code you can press **⌘⇧B** instead, which starts both.

Edited a file in `backend/content/`? Run `.venv/bin/python seed.py` from `backend/` and refresh the page. You don't need to restart anything.

## Deploy

- **Render (backend):** New Web Service from this repo.
  - Root directory `backend`
  - Build command `pip install -r requirements.txt`
  - Start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - Environment variables: `PYTHON_VERSION=3.13.17`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS` (set this to the Vercel URL)
- **Vercel (frontend):** New Project from this repo.
  - Root directory `frontend`
  - Environment variable `VITE_API_URL` = the Render URL

Free Render servers sleep after about 15 minutes, so the first request can take around 50 seconds.

## More

- [ARCHITECTURE.md](ARCHITECTURE.md) explains how a request flows through the code, file by file.
- Secrets live only in `.env` files and the hosts' settings pages, never in this repo.
