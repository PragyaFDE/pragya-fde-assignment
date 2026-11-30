// The FDE Codex: every concept you meet becomes a card you collect. Locked cards stay mysterious.
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../api'
import { sfx } from '../sound'

const REGION_NAMES = {
  'stack-town': 'Stack Town',
  'voice-valley': 'Voice Valley',
  'telephony-harbor': 'Telephony Harbor',
  'sdk-city': 'SDK City',
  'cloud-peaks': 'Cloud Peaks',
  'client-summit': 'Client Summit',
}

export default function Codex() {
  const [entries, setEntries] = useState(null)
  const [open, setOpen] = useState(null)

  useEffect(() => {
    api('/codex').then(setEntries)
  }, [])

  if (!entries) return <p className="pixel blink wrap" style={{ fontSize: 12 }}>OPENING CODEX…</p>

  const unlocked = entries.filter((e) => e.unlocked).length
  const byRegion = Object.entries(
    entries.reduce((acc, e) => ((acc[e.region_slug] ??= []).push(e), acc), {}),
  )

  return (
    <main className="screen wrap">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 className="pixel" style={{ fontSize: 16, margin: 0 }}>FDE CODEX</h1>
        <p className="tiny gold" style={{ margin: 0 }}>{unlocked}/{entries.length} DISCOVERED</p>
      </div>
      <div className="xpbar" style={{ width: '100%', margin: '12px 0 24px' }}>
        <div className="track"><div className="fill" style={{ width: `${(unlocked / entries.length) * 100}%`, background: 'var(--teal)' }} /></div>
      </div>

      {byRegion.map(([region, list]) => (
        <section key={region} style={{ marginBottom: 28 }}>
          <h2 className="tiny muted" style={{ margin: '0 0 12px' }}>── {REGION_NAMES[region]?.toUpperCase()} ──</h2>
          <div className="grid codex-grid">
            {list.map((e, i) => (
              <motion.button
                key={e.slug}
                className={`codex-card clickable ${e.unlocked ? 'on' : ''}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                onClick={() => {
                  if (!e.unlocked) return sfx.wrong()
                  sfx.select()
                  setOpen(e)
                }}
                aria-label={e.unlocked ? e.title : 'Locked card'}
              >
                <span className="num">#{String(e.order_idx).padStart(3, '0')}</span>
                <span className="glyph">{e.unlocked ? e.title.match(/[a-z0-9]/i)?.[0].toUpperCase() : '?'}</span>
                <span className="t">{e.unlocked ? e.title : '???'}</span>
                <span className="cat">{e.category}</span>
              </motion.button>
            ))}
          </div>
        </section>
      ))}

      <AnimatePresence>
        {open && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="pbox modal" initial={{ scale: 0.8, rotateY: 90 }} animate={{ scale: 1, rotateY: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <h2>#{String(open.order_idx).padStart(3, '0')} {open.title}</h2>
                <button className="pbtn small ghost" onClick={() => setOpen(null)} autoFocus>CLOSE ✕</button>
              </div>
              <p className="tiny muted" style={{ marginTop: 0 }}>{open.category.toUpperCase()} · {REGION_NAMES[open.region_slug]}</p>
              <div className="pbox cream" style={{ padding: 14, margin: '14px 0' }}>
                <span className="tiny" style={{ color: '#5a5f8a' }}>IN STACK TOWN TERMS</span>
                <p style={{ margin: '8px 0 0', fontSize: 26 }}>{open.analogy}</p>
              </div>
              <p style={{ fontSize: 24 }}>{open.body}</p>
              {open.link_url && (
                <a className="pbtn small teal" href={open.link_url} target="_blank" rel="noreferrer">
                  📚 {open.link_label} ↗
                </a>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
