// The world map: six regions, one per training week. Only open regions can be entered.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { api } from '../api'
import { sfx } from '../sound'
import { HOUSE, LOCK, PLAYER, Sprite, TOWER, TREE } from '../sprites'

// Where each island sits on the map (% of width / height) and its colours.
const LAYOUT = {
  'stack-town': { x: 14, y: 66, land: '#5fb86a', deco: 'house' },
  'voice-valley': { x: 31, y: 30, land: '#7cc47f', deco: 'tree' },
  'telephony-harbor': { x: 49, y: 68, land: '#6fb7a8', deco: 'tower' },
  'sdk-city': { x: 64, y: 30, land: '#8fa4d8', deco: 'house' },
  'cloud-peaks': { x: 80, y: 66, land: '#b9c3e0', deco: 'tree' },
  'client-summit': { x: 89, y: 24, land: '#d9b26f', deco: 'tower' },
}
const DECO = { house: HOUSE, tree: TREE, tower: TOWER }

export default function WorldMap() {
  const [regions, setRegions] = useState(null)
  const [selected, setSelected] = useState('stack-town')
  const [error, setError] = useState('')
  const nav = useNavigate()

  useEffect(() => {
    api('/world').then(setRegions).catch((e) => setError(e.message))
  }, [])

  if (error) return <p className="err wrap">{error}</p>
  if (!regions) return <p className="pixel blink wrap" style={{ fontSize: 12 }}>LOADING MAP…</p>

  const sel = regions.find((r) => r.slug === selected)
  const done = sel.quests.filter((q) => q.done).length
  const enter = (r) => {
    if (!r.is_open) return sfx.wrong()
    sfx.select()
    nav(`/town/${r.slug}`)
  }
  const pts = regions.map((r) => `${LAYOUT[r.slug].x},${LAYOUT[r.slug].y}`).join(' ')

  return (
    <main className="screen wrap">
      <h1 className="pixel" style={{ fontSize: 16, margin: '0 0 16px' }}>
        THE FDE ARCHIPELAGO <span className="muted tiny">· 6 regions · 6 weeks</span>
      </h1>
      <div className="grid map-layout">
        {/* the ocean */}
        <div
          className="pbox"
          style={{
            position: 'relative',
            padding: 0,
            aspectRatio: '16 / 10',
            overflow: 'hidden',
            background:
              'radial-gradient(circle at 30% 20%, #3f7fbf 0, transparent 60%), repeating-linear-gradient(0deg, #2f5f9e 0 6px, #2c5a96 6px 12px)',
          }}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
            <polyline points={pts} fill="none" stroke="#f4f1de" strokeOpacity="0.6" strokeWidth="0.6" strokeDasharray="1.5 1.5" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} />
          </svg>
          {regions.map((r, i) => {
            const L = LAYOUT[r.slug]
            const isSel = r.slug === selected
            return (
              <motion.button
                key={r.slug}
                className="island clickable"
                aria-label={`${r.name}, ${r.week}${r.is_open ? '' : ', locked'}`}
                style={{ left: `${L.x}%`, top: `${L.y}%`, '--land': L.land, filter: r.is_open ? 'none' : 'grayscale(0.85) brightness(0.7)' }}
                initial={{ scale: 0 }}
                animate={{ scale: isSel ? 1.12 : 1 }}
                transition={{ delay: i * 0.08, type: 'spring', stiffness: 260, damping: 18 }}
                onClick={() => {
                  sfx.blip()
                  if (isSel) enter(r)
                  else setSelected(r.slug)
                }}
              >
                <span className="land">
                  <Sprite data={DECO[L.deco]} scale={2} label="" palette={undefined} />
                  {!r.is_open && <Sprite data={LOCK} scale={3} className="lock" label="Locked" />}
                  {r.badge?.earned && <span className="star">★</span>}
                </span>
                <span className={`plate ${isSel ? 'sel' : ''}`}>{r.name}</span>
              </motion.button>
            )
          })}
          {/* you are here */}
          <motion.div
            style={{ position: 'absolute', left: `${LAYOUT['stack-town'].x}%`, top: `${LAYOUT['stack-town'].y}%`, translate: '-50% calc(-100% - min(3.4vw, 40px))', pointerEvents: 'none', zIndex: 3 }}
            animate={{ y: [0, -6, 0] }}
            transition={{ repeat: Infinity, duration: 1 }}
          >
            <Sprite data={PLAYER} scale={2.5} label="You are here" />
          </motion.div>
        </div>

        {/* selected region */}
        <motion.aside key={sel.slug} className="pbox" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
          <p className="tiny gold" style={{ margin: 0 }}>{sel.week.toUpperCase()}</p>
          <h2 className="pixel" style={{ fontSize: 15, margin: '10px 0' }}>{sel.name}</h2>
          <p style={{ margin: '0 0 8px', color: 'var(--sky)' }}>{sel.tagline}</p>
          <p className="muted" style={{ marginTop: 0 }}>{sel.description}</p>
          {sel.is_open ? (
            <>
              <p className="tiny">QUESTS {done}/{sel.quests.length}</p>
              <ul className="questlist">
                {sel.quests.map((q) => (
                  <li key={q.slug} className={q.done ? 'done' : ''}>
                    <span>{q.done ? '✔' : '○'}</span> {q.title} <span className="gold">+{q.xp_reward}</span>
                  </li>
                ))}
              </ul>
              <button className="pbtn" style={{ width: '100%' }} onClick={() => enter(sel)}>
                ▶ ENTER {sel.name.toUpperCase()}
              </button>
            </>
          ) : (
            <p className="pixel" style={{ fontSize: 10, color: 'var(--pink)' }}>🔒 Opens in {sel.week}</p>
          )}
          {sel.badge && (
            <div className="row" style={{ marginTop: 16 }}>
              <div className={`medal ${sel.badge.earned ? 'earned' : ''}`} style={{ width: 44, height: 44, fontSize: 14 }}>★</div>
              <div>
                <div className="tiny">{sel.badge.name}</div>
                <div className="muted" style={{ fontSize: 17 }}>{sel.badge.earned ? 'Earned!' : 'Clear every quest here to earn it.'}</div>
              </div>
            </div>
          )}
        </motion.aside>
      </div>
    </main>
  )
}
