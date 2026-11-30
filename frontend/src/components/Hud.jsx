// The bar at the top of every in-game screen: who you are, your level, XP, Echo, and the menu.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useGame } from '../game'
import { isMuted, setMuted, sfx } from '../sound'
import { ECHO, ECHO_STAGE_NAME, PLAYER, Sprite, echoStage } from '../sprites'

export default function Hud() {
  const { me, logout } = useGame()
  const nav = useNavigate()
  const [muted, setM] = useState(isMuted())
  if (!me) return null
  const lv = me.level
  const span = lv.next_level_xp ? lv.next_level_xp - lv.level_floor : 1
  const pct = lv.next_level_xp ? Math.min(100, ((lv.xp - lv.level_floor) / span) * 100) : 100
  const stage = echoStage(lv.level)

  return (
    <header className="hud">
      <Link to="/map" className="who" style={{ textDecoration: 'none', color: 'inherit' }} onClick={() => sfx.select()}>
        <Sprite data={PLAYER} scale={2.5} label="Your avatar" />
        <div>
          <div className="name">{me.display_name}</div>
          <div className="title">
            Lv.{lv.level} {lv.title}
          </div>
        </div>
      </Link>
      <div className="xpbar" title={`${lv.xp} XP`}>
        <div className="track">
          <div className="fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="nums">
          <span>{lv.xp} XP</span>
          <span>{lv.next_level_xp ? `next ${lv.next_level_xp}` : 'MAX'}</span>
        </div>
      </div>
      <div className="row" title={ECHO_STAGE_NAME[stage]} style={{ gap: 6 }}>
        <Sprite data={ECHO[stage]} scale={2.5} className="bob" label={ECHO_STAGE_NAME[stage]} />
      </div>
      <div className="spacer" />
      <nav className="menu">
        <Link className="pbtn small" to="/map" onClick={() => sfx.select()}>MAP</Link>
        <Link className="pbtn small teal" to="/codex" onClick={() => sfx.select()}>
          CODEX {me.codex_unlocked}/{me.codex_total}
        </Link>
        <Link className="pbtn small teal" to="/radio" onClick={() => sfx.select()}>RADIO</Link>
        <Link className="pbtn small teal" to="/card" onClick={() => sfx.select()}>FDE CARD</Link>
        <button
          className="pbtn small ghost"
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          onClick={() => {
            setMuted(!muted)
            setM(!muted)
          }}
        >
          {muted ? '♪ OFF' : '♪ ON'}
        </button>
        <button
          className="pbtn small ghost"
          onClick={() => {
            logout()
            nav('/')
          }}
        >
          SAVE & QUIT
        </button>
      </nav>
    </header>
  )
}
