// Title screen. Also wakes the backend up: free Render servers nap when nobody visits.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { API_URL } from '../api'
import { useGame } from '../game'
import { sfx } from '../sound'
import { ECHO, PLAYER, PROFESSOR, Sprite } from '../sprites'

export default function Title() {
  const nav = useNavigate()
  const { me } = useGame()
  const [server, setServer] = useState('checking') // checking | slow | up | down

  useEffect(() => {
    let done = false
    const slow = setTimeout(() => !done && setServer('slow'), 2500)
    const ping = async (tries = 0) => {
      try {
        const r = await fetch(`${API_URL}/health`)
        if (!r.ok) throw new Error()
        done = true
        setServer('up')
      } catch {
        if (tries < 20) setTimeout(() => ping(tries + 1), 3000)
        else setServer('down')
      }
    }
    ping()
    return () => clearTimeout(slow)
  }, [])

  const start = () => {
    if (server !== 'up') return
    sfx.select()
    nav(me ? (me.intro_done ? '/map' : '/intro') : '/login')
  }

  useEffect(() => {
    const onKey = (e) => (e.key === 'Enter' || e.key === ' ') && start()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <main className="screen center" style={{ padding: 16 }}>
      <div style={{ textAlign: 'center', maxWidth: 760 }}>
        <motion.p className="tiny muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
          REVRAG · FDE TRAINING
        </motion.p>
        <motion.h1
          className="pixel"
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 120, damping: 12 }}
          style={{
            fontSize: 'clamp(26px, 6vw, 56px)',
            margin: '18px 0 10px',
            color: 'var(--gold)',
            textShadow: '4px 4px 0 #d9822b, 8px 8px 0 var(--ink)',
            lineHeight: 1.2,
          }}
        >
          FORWARD
          <br />
          DEPLOYED
        </motion.h1>
        <motion.p
          className="pixel"
          style={{ fontSize: 'clamp(9px, 1.8vw, 13px)', color: 'var(--sky)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        >
          How to become a good FDE at RevRag
        </motion.p>

        <motion.div
          className="row"
          style={{ justifyContent: 'center', alignItems: 'flex-end', gap: 28, margin: '36px 0' }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
        >
          <Sprite data={PROFESSOR} scale={5} label="The Professor" />
          <Sprite data={PLAYER} scale={5} className="bob" label="You" />
          <Sprite data={ECHO[1]} scale={5} className="bob" label="Echo" />
        </motion.div>

        {server === 'up' ? (
          <button className="pbtn" style={{ fontSize: 16, padding: '16px 24px' }} onClick={start}>
            <span className="blink">▶</span> PRESS START
          </button>
        ) : server === 'down' ? (
          <p className="err">Can't reach the server. Is the backend running?</p>
        ) : (
          <p className="pixel" style={{ fontSize: 11 }}>
            {server === 'slow' ? (
              <>
                The Professor is waking up<span className="blink">…</span>
                <br />
                <span className="muted" style={{ fontFamily: 'var(--body)', fontSize: 20 }}>
                  (free servers take a nap when nobody visits. Up to a minute.)
                </span>
              </>
            ) : (
              <span className="blink">CONNECTING…</span>
            )}
          </p>
        )}

        <p style={{ marginTop: 36 }}>
          <Link to="/radio" className="tiny" onClick={() => sfx.select()}>
            📻 FIELD RADIO · PUBLIC CALL LOG
          </Link>
        </p>
      </div>
    </main>
  )
}
