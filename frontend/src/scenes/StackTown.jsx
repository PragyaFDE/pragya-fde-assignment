// Stack Town: every app is a restaurant. Click a building: you walk there, and its keeper explains it.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../api'
import DialogBox from '../components/DialogBox'
import { useGame } from '../game'
import { sfx } from '../sound'
import { ARENA, BOARD, BOOK, C, HOUSE, PLAYER, PROFESSOR, Sprite, TOWER, TREE } from '../sprites'

const roof = (color) => ({ ...C, r: color })

// The four restaurant buildings. Each one unlocks a Codex card when you visit it.
const SPOTS = [
  {
    id: 'frontend', name: 'Dining Room', role: 'FRONTEND', x: 14, y: 26, sprite: HOUSE, palette: roof('#2ec4b6'),
    keeper: 'HOST MEERA',
    lines: [
      'Welcome to the Dining Room! This is the FRONTEND: everything customers see and touch.',
      'The page, the buttons, the list of calls. On the web it runs in the browser, usually built with React.',
      "Two things to remember. One: it runs on the customer's device, so anyone can peek inside. Keys and passwords NEVER go here.",
      "Two: we don't keep any food out here. When a customer wants data, we ask the Waiter to fetch it from the Kitchen.",
    ],
  },
  {
    id: 'api', name: "Waiter's Post", role: 'API', x: 38, y: 26, sprite: HOUSE, palette: roof('#ffd166'),
    keeper: 'WAITER ARJUN',
    lines: [
      "I'm the Waiter, also known as the API. I carry orders to the Kitchen and bring the dishes back.",
      'Every order has a METHOD and an ADDRESS. GET /calls means "show me all the calls". POST /calls means "add this new call".',
      'I only take orders that are on the menu. Ask for a door that doesn\'t exist and you get a 404. No key? 401.',
      'Want to place an order yourself? Head to the Radio Tower. You can send me a real request with curl!',
    ],
  },
  {
    id: 'backend', name: 'Kitchen', role: 'BACKEND', x: 62, y: 26, sprite: HOUSE, palette: roof('#ef476f'),
    keeper: 'CHEF KIRAN',
    lines: [
      'This is the Kitchen: the BACKEND. Every order goes through four steps here.',
      'Step 1: Is it allowed? We check who is asking, usually with an API key. Step 2: Is it valid? Does the order have everything it needs?',
      'Step 3: Do the work. Read or write the Pantry, or call other services, like an LLM. Step 4: Reply with a status code and the dish, usually as JSON.',
      'And the secret recipes? They stay back here, in environment variables. Never out in the Dining Room.',
    ],
  },
  {
    id: 'database', name: 'Pantry', role: 'DATABASE', x: 86, y: 26, sprite: HOUSE, palette: roof('#9b8cff'),
    keeper: 'KEEPER IMRAN',
    lines: [
      'The Pantry! I keep everything: every call, every lead, stored safely. I\'m the DATABASE.',
      'In Postgres, everything lives in tables. Each row is one call. Each column is one detail: id, caller, summary, created_at.',
      'GET /calls becomes SELECT caller, summary FROM calls. POST /calls becomes INSERT INTO calls.',
      'The Kitchen can restart and nothing here is lost. And only the Kitchen talks to me, never the Dining Room.',
    ],
  },
]

const EXTRAS = [
  { id: 'radio', name: 'Radio Tower', role: 'CURL QUEST', x: 12, y: 74, sprite: TOWER },
  { id: 'board', name: 'Notice Board', role: 'FIELD NOTES', x: 33, y: 78, sprite: BOARD },
  { id: 'library', name: 'Library', role: 'VOICE AI PRIMER', x: 69, y: 77, sprite: BOOK },
  { id: 'arena', name: 'Duel Arena', role: 'STATUS CODES', x: 86, y: 74, sprite: ARENA, palette: roof('#ff6b6b') },
]
const PRIMER_URL = 'https://voiceaiandvoiceagents.com/'
const PROF_POS = { x: 51, y: 70 }
const TREES = [[4, 52], [96, 52], [22, 92], [40, 93], [60, 93], [78, 93], [96, 92], [3, 90]]

export default function StackTown() {
  const { me, pullEvents } = useGame()
  const nav = useNavigate()
  const [region, setRegion] = useState(null)
  const [pos, setPos] = useState({ x: 50, y: 50 })
  const [talk, setTalk] = useState(null) // { speaker, lines, after }
  const [notes, setNotes] = useState(false)
  const [library, setLibrary] = useState(false)

  const load = () => api('/world').then((w) => setRegion(w.find((r) => r.slug === 'stack-town')))
  useEffect(() => {
    load()
  }, [me?.level?.xp]) // reload quests whenever XP changes

  const walkTo = (x, y, then) => {
    sfx.blip()
    setPos({ x, y: y + 13 })
    setTimeout(then, 550)
  }

  const visit = (s) =>
    walkTo(s.x, s.y, () =>
      setTalk({
        speaker: s.keeper,
        lines: s.lines.map((text) => ({ speaker: s.keeper, text })),
        after: async () => {
          await api(`/codex/${s.id}/visit`, { method: 'POST' })
          pullEvents()
        },
      }),
    )

  const quests = region?.quests ?? []
  const next = quests.find((q) => !q.done)

  const professor = () =>
    walkTo(PROF_POS.x, PROF_POS.y - 6, () => {
      const P = 'PROF. REV'
      const hint = {
        'restaurant-tour': 'Visit all four restaurant buildings along the top: the Dining Room, the Waiter\'s Post, the Kitchen and the Pantry.',
        'first-transmission': 'Climb the Radio Tower! It will show you a real curl command with your own Field Key. Run it in your terminal.',
        'status-code-duel': 'A Wild Request is lurking in the Duel Arena. Pick the right status code to beat it!',
      }
      setTalk({
        speaker: P,
        lines: next
          ? [
              { speaker: P, text: `Your next quest: ${next.title}.` },
              { speaker: P, text: hint[next.slug] ?? next.description },
            ]
          : [
              { speaker: P, text: `Outstanding, ${me.display_name}! You've cleared Stack Town.` },
              { speaker: P, text: "Voice Valley opens in Week 2. Until then, read the Voice AI primer in the Library… and keep your secrets in the .env Vault!" },
            ],
      })
    })

  const extra = (e) =>
    walkTo(e.x, e.y, () => {
      if (e.id === 'radio') nav('/radio')
      if (e.id === 'arena') nav('/duel')
      if (e.id === 'board') setNotes(true)
      if (e.id === 'library') setLibrary(true)
    })

  return (
    <main className="screen wrap">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <h1 className="pixel" style={{ fontSize: 16, margin: 0 }}>
          STACK TOWN <span className="tiny muted">· where every app is a restaurant</span>
        </h1>
        <button className="pbtn small ghost" onClick={() => nav('/map')}>◀ WORLD MAP</button>
      </div>

      <div className="grid town-layout">
        <div className="pbox town" style={{ padding: 0 }}>
          <div className="road" />
          <div className="road v" />
          {TREES.map(([x, y], i) => (
            <div key={i} className="thing" style={{ left: `${x}%`, top: `${y}%` }}>
              <Sprite data={TREE} scale={3} label="" />
            </div>
          ))}
          {SPOTS.map((s) => (
            <button key={s.id} className="thing building clickable" style={{ left: `${s.x}%`, top: `${s.y}%` }} onClick={() => visit(s)} aria-label={`${s.name} (${s.role})`}>
              <span className="sign">{s.role}</span>
              <Sprite data={s.sprite} palette={s.palette} scale={3.5} label="" />
              <span className="name">{s.name}</span>
            </button>
          ))}
          {EXTRAS.map((e) => {
            const q = { radio: 'first-transmission', arena: 'status-code-duel' }[e.id]
            const pending = q && quests.find((x) => x.slug === q && !x.done)
            return (
              <button key={e.id} className="thing building clickable" style={{ left: `${e.x}%`, top: `${e.y}%` }} onClick={() => extra(e)} aria-label={e.name}>
                {pending && <span className="alert bob">!</span>}
                <span className="sign">{e.role}</span>
                <Sprite data={e.sprite} palette={e.palette ?? C} scale={3.5} label="" />
                <span className="name">{e.name}</span>
              </button>
            )
          })}
          <button className="thing building clickable" style={{ left: `${PROF_POS.x}%`, top: `${PROF_POS.y}%` }} onClick={professor} aria-label="Talk to Professor Rev">
            {next && <span className="alert bob">?</span>}
            <Sprite data={PROFESSOR} scale={2.5} label="" />
            <span className="name">Prof. Rev</span>
          </button>
          <motion.div
            className="thing"
            style={{ zIndex: 5, pointerEvents: 'none' }}
            animate={{ left: `${pos.x}%`, top: `${pos.y}%` }}
            transition={{ duration: 0.5, ease: 'linear' }}
          >
            <Sprite data={PLAYER} scale={2.5} label="You" />
          </motion.div>
        </div>

        <aside className="pbox">
          <p className="tiny gold" style={{ marginTop: 0 }}>QUEST LOG</p>
          <ul className="questlist">
            {quests.map((q) => (
              <li key={q.slug} className={q.done ? 'done' : ''}>
                <div>
                  <span>{q.done ? '✔' : '○'}</span> {q.title} <span className="gold">+{q.xp_reward}</span>
                </div>
                {!q.done && <div className="muted" style={{ fontSize: 18 }}>{q.description}</div>}
              </li>
            ))}
          </ul>
          {region?.badge && (
            <div className="row">
              <div className={`medal ${region.badge.earned ? 'earned' : ''}`} style={{ width: 44, height: 44, fontSize: 14 }}>★</div>
              <div className="tiny" style={{ lineHeight: 1.6 }}>
                {region.badge.name}
                <br />
                <span className="muted">{region.badge.earned ? 'EARNED' : `+${region.badge.xp_bonus} XP BONUS`}</span>
              </div>
            </div>
          )}
          <p className="muted" style={{ fontSize: 18, marginBottom: 0 }}>Tip: click a building to walk there. Space or Enter moves the dialog along.</p>
        </aside>
      </div>

      <AnimatePresence>
        {talk && (
          <motion.div className="talk" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}>
            <DialogBox
              key={talk.speaker + talk.lines[0].text}
              lines={talk.lines}
              onDone={() => {
                const after = talk.after
                setTalk(null)
                after?.()
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {library && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setLibrary(false)}>
            <div className="pbox modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <h2>THE LIBRARY</h2>
                <button className="pbtn small ghost" onClick={() => setLibrary(false)} autoFocus>CLOSE ✕</button>
              </div>
              <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
                <Sprite data={BOOK} scale={4} label="" />
                <div>
                  <p className="tiny gold" style={{ marginTop: 0 }}>REQUIRED READING · WEEKS 1–2</p>
                  <h3 className="pixel" style={{ fontSize: 12, margin: '0 0 10px' }}>Voice AI &amp; Voice Agents: An Illustrated Primer</h3>
                  <p style={{ marginTop: 0 }}>
                    How a voice agent hears, thinks and speaks: speech-to-text, the LLM, text-to-speech, and keeping the
                    whole loop fast. Read it across the first two weeks. It's what Voice Valley is built on, and the cohort
                    discusses it at the Week 3 kickoff.
                  </p>
                  <a className="pbtn teal" href={PRIMER_URL} target="_blank" rel="noreferrer" onClick={() => sfx.select()}>
                    📖 OPEN THE PRIMER ↗
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {notes && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setNotes(false)}>
            <div className="pbox modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <h2>FIELD NOTES</h2>
                <button className="pbtn small ghost" onClick={() => setNotes(false)} autoFocus>CLOSE ✕</button>
              </div>
              <p className="muted" style={{ marginTop: 0 }}>Advice pinned here by FDEs who came before you.</p>
              <div className="grid">
                {region?.field_notes.map((n) => (
                  <div key={n.slug} className="pbox cream" style={{ padding: 14 }}>
                    <p style={{ margin: '0 0 8px' }}>“{n.body}”</p>
                    <p className="tiny" style={{ margin: 0, color: '#5a5f8a' }}>
                      ✎ {n.author} · {n.role}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
