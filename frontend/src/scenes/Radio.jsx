// The Field Radio: the P1 call log. Lists every row of the calls table, live.
// Logged-in players also see the First Transmission quest: a real curl command with their Field Key.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { API_URL, api } from '../api'
import Hud from '../components/Hud'
import { useGame } from '../game'
import { sfx } from '../sound'

function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return new Date(iso).toLocaleDateString()
}

export default function Radio() {
  const { me } = useGame()
  const [calls, setCalls] = useState(null)
  const [error, setError] = useState('')
  const [reveal, setReveal] = useState(false)
  const [copied, setCopied] = useState('')
  const [incoming, setIncoming] = useState(false)
  const lastTop = useRef(null)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const rows = await api('/calls')
        if (!alive) return
        setError('')
        if (lastTop.current !== null && rows[0] && rows[0].id !== lastTop.current) {
          sfx.radio()
          setIncoming(true)
          setTimeout(() => setIncoming(false), 2500)
        }
        lastTop.current = rows[0]?.id ?? 0
        setCalls(rows)
      } catch (e) {
        if (alive) setError(e.message)
      }
    }
    load()
    const t = setInterval(load, 4000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])

  const questDone = me?.quests_done.includes('first-transmission')
  const key = me?.field_key ?? ''
  const shownKey = reveal ? key : key.slice(0, 4) + '•'.repeat(12)
  const curl = (k) =>
    `curl -X POST ${API_URL}/calls \\\n  -H "Content-Type: application/json" \\\n  -H "x-api-key: ${k}" \\\n  -d '{"caller": "Asha", "summary": "Wants a loan for her shop"}'`

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      sfx.select()
      setTimeout(() => setCopied(''), 1500)
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <>
      {me && <Hud />}
      <main className="screen wrap">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1 className="pixel" style={{ fontSize: 16, margin: 0 }}>📻 FIELD RADIO</h1>
          {!me && <Link className="pbtn small ghost" to="/">◀ TITLE</Link>}
        </div>
        <p className="muted">Every call saved through <code>POST /calls</code> comes through here. This is the P1 call log: a React page reading <code>GET /calls</code> from the Python API, which reads the <code>calls</code> table in Postgres.</p>

        <div className="grid radio-layout">
          {me && (
            <section className="pbox">
              <p className="tiny gold" style={{ marginTop: 0 }}>
                QUEST · FIRST TRANSMISSION {questDone ? <span style={{ color: 'var(--green)' }}>✔ COMPLETE</span> : '+150 XP'}
              </p>
              <p style={{ marginTop: 0 }}>Send a call to the radio from <b>your own terminal</b>. Your Field Key tells the server it's you.</p>
              <span className="label">YOUR FIELD KEY</span>
              <div className="row" style={{ gap: 8 }}>
                <code className="keybox">{shownKey}</code>
                <button className="pbtn small ghost" onClick={() => setReveal(!reveal)}>{reveal ? 'HIDE' : 'SHOW'}</button>
                <button className="pbtn small ghost" onClick={() => copy(key, 'key')}>{copied === 'key' ? 'COPIED!' : 'COPY'}</button>
              </div>
              <p className="muted" style={{ fontSize: 18 }}>🔒 Treat it like a real API key: no screenshots, no chats, no GitHub.</p>
              <span className="label">1 · OPEN A TERMINAL AND RUN</span>
              <pre className="code">{curl(shownKey)}</pre>
              <button className="pbtn small teal" onClick={() => copy(curl(key), 'curl')}>{copied === 'curl' ? 'COPIED!' : 'COPY COMMAND'}</button>
              <span className="label">2 · WATCH THE RADIO</span>
              <p style={{ margin: 0 }}>Your call shows up on the right within a few seconds. Then try breaking it on purpose:</p>
              <ul style={{ margin: '6px 0 0', paddingLeft: 22 }}>
                <li>Change the key → <b>401</b></li>
                <li>Remove <code>"caller"</code> → <b>400</b></li>
                <li>Call <code>/cals</code> → <b>404</b></li>
              </ul>
            </section>
          )}

          <section className="pbox radio" style={{ gridColumn: me ? 'auto' : '1 / -1' }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <span className="tiny">
                <span className="blink" style={{ color: 'var(--red)' }}>●</span> LIVE · {calls?.length ?? 0} TRANSMISSIONS
              </span>
              <AnimatePresence>
                {incoming && (
                  <motion.span className="tiny gold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    📡 INCOMING!
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            {error && <p className="err">{error}</p>}
            {calls?.length === 0 && <p className="muted">Static… nobody has called in yet. Be the first!</p>}
            <ol className="calls">
              <AnimatePresence initial={false}>
                {calls?.map((c) => (
                  <motion.li key={c.id} layout initial={{ opacity: 0, x: -30, backgroundColor: 'rgba(255,209,102,0.35)' }} animate={{ opacity: 1, x: 0, backgroundColor: 'rgba(255,209,102,0)' }} transition={{ duration: 1 }}>
                    <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
                      <span className="pixel" style={{ fontSize: 10, color: 'var(--sky)' }}>#{c.id} · {c.caller}</span>
                      <span className="tiny muted">{timeAgo(c.created_at)}</span>
                    </div>
                    <div style={{ marginTop: 4 }}>{c.summary}</div>
                    <div className="tiny muted" style={{ marginTop: 4 }}>
                      {c.sent_by ? <>✔ SENT BY <span className="gold">{c.sent_by.toUpperCase()}</span></> : 'ANONYMOUS (NO FIELD KEY)'}
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          </section>
        </div>
      </main>
    </>
  )
}
