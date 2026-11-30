// Your FDE Card: level, badges, Echo, and the cohort leaderboard.
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { api } from '../api'
import { useGame } from '../game'
import { ECHO, ECHO_STAGE_NAME, PLAYER, Sprite, echoStage } from '../sprites'

export default function Card() {
  const { me } = useGame()
  const [world, setWorld] = useState([])
  const [board, setBoard] = useState([])

  useEffect(() => {
    api('/world').then(setWorld)
    api('/leaderboard').then(setBoard)
  }, [])

  const stage = echoStage(me.level.level)

  return (
    <main className="screen wrap">
      <h1 className="pixel" style={{ fontSize: 16, margin: '0 0 16px' }}>FDE CARD</h1>
      <div className="grid card-layout">
        <motion.section className="pbox fdecard" initial={{ rotateX: 60, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="tiny gold">REVRAG · FORWARD DEPLOYED</span>
            <span className="tiny muted">ID #{String(me.id).padStart(4, '0')}</span>
          </div>
          <div className="row" style={{ gap: 24, margin: '20px 0', alignItems: 'flex-end' }}>
            <div className="pbox cream" style={{ padding: 12 }}>
              <Sprite data={PLAYER} scale={6} label="You" />
            </div>
            <div style={{ flex: 1, minWidth: 180 }}>
              <p className="pixel" style={{ fontSize: 16, margin: 0 }}>{me.display_name}</p>
              <p className="tiny gold">Lv.{me.level.level} · {me.level.title}</p>
              <p style={{ margin: 0 }}>{me.level.xp} XP · {me.quests_done.length} quests · {me.codex_unlocked} Codex cards</p>
            </div>
            <div style={{ textAlign: 'center' }}>
              <Sprite data={ECHO[stage]} scale={5} className="bob" label="Echo" />
              <p className="tiny muted" style={{ maxWidth: 140 }}>{ECHO_STAGE_NAME[stage]}</p>
            </div>
          </div>
          <p className="tiny" style={{ marginBottom: 12 }}>BADGE CASE</p>
          <div className="badges">
            {world.map((r) => r.badge && (
              <div key={r.slug} className="badge-slot" title={r.badge.description}>
                <div className={`medal ${r.badge.earned ? 'earned' : ''}`}>{r.badge.earned ? '★' : '?'}</div>
                <span className="tiny" style={{ fontSize: 7 }}>{r.badge.earned ? r.badge.name : r.week}</span>
              </div>
            ))}
          </div>
        </motion.section>

        <section className="pbox">
          <p className="tiny gold" style={{ marginTop: 0 }}>🏆 COHORT LEADERBOARD</p>
          <ol className="leader">
            {board.map((p, i) => (
              <li key={i} className={p.display_name === me.display_name ? 'me' : ''}>
                <span className="pixel rank">{i + 1}</span>
                <span style={{ flex: 1 }}>
                  {p.display_name}
                  <br />
                  <span className="tiny muted">{p.title}</span>
                </span>
                <span className="tiny">{'★'.repeat(p.badges)}</span>
                <span className="pixel gold" style={{ fontSize: 10 }}>{p.xp}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  )
}
