// The Status Code Duel: a Wild Request appears, and you pick the right status code to beat it.
// The answers live on the server, which also re-scores the whole duel at the end.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { api } from '../api'
import { useGame } from '../game'
import { sfx } from '../sound'
import { PLAYER, Sprite, WILD_REQUEST } from '../sprites'

const MOVES = [
  { code: 200, name: 'OK' },
  { code: 201, name: 'CREATED' },
  { code: 400, name: 'BAD REQUEST' },
  { code: 401, name: 'UNAUTHORIZED' },
  { code: 404, name: 'NOT FOUND' },
  { code: 500, name: 'SERVER ERROR' },
]
const HEARTS = 3

export default function Duel() {
  const { me, pullEvents } = useGame()
  const nav = useNavigate()
  const [qs, setQs] = useState(null)
  const [round, setRound] = useState(0)
  const [answers, setAnswers] = useState([])
  const [result, setResult] = useState(null) // the last answer's feedback
  const [hearts, setHearts] = useState(HEARTS)
  const [phase, setPhase] = useState('intro') // intro | choose | feedback | won | lost
  const [fx, setFx] = useState('') // 'enemy-hit' | 'me-hit'
  const [busy, setBusy] = useState(false)

  const start = useCallback(async () => {
    setQs(null)
    const q = await api('/duel/questions')
    setQs(q)
    setRound(0)
    setAnswers([])
    setHearts(HEARTS)
    setResult(null)
    setPhase('intro')
  }, [])

  useEffect(() => {
    start()
  }, [start])

  if (!qs) return <p className="pixel blink wrap" style={{ fontSize: 12 }}>A WILD REQUEST IS APPROACHING…</p>

  const q = qs[round]
  const correctCount = answers.filter((a) => a.correct).length
  const enemyHp = Math.max(0, 100 - (correctCount / qs.length) * 100)

  const choose = async (code) => {
    if (busy) return
    setBusy(true)
    const r = await api('/duel/check', { method: 'POST', body: { slug: q.slug, code } })
    setBusy(false)
    const next = [...answers, { slug: q.slug, code, correct: r.correct }]
    setAnswers(next)
    setResult(r)
    setPhase('feedback')
    if (r.correct) {
      sfx.hit()
      setTimeout(sfx.correct, 120)
      setFx('enemy-hit')
    } else {
      sfx.wrong()
      setFx('me-hit')
      setHearts((h) => h - 1)
    }
    setTimeout(() => setFx(''), 500)
  }

  const proceed = async () => {
    sfx.select()
    const wrong = answers.filter((a) => !a.correct).length
    if (wrong >= HEARTS) return setPhase('lost')
    if (round + 1 < qs.length) {
      setRound(round + 1)
      setResult(null)
      setPhase('choose')
      return
    }
    const r = await api('/duel/finish', { method: 'POST', body: { answers: answers.map(({ slug, code }) => ({ slug, code })) } })
    if (r.won) {
      setPhase('won')
      sfx.levelUp()
      setTimeout(pullEvents, 300)
    } else setPhase('lost')
  }

  return (
    <main className="screen wrap" style={{ maxWidth: 900 }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <h1 className="pixel" style={{ fontSize: 16, margin: 0 }}>DUEL ARENA</h1>
        <button className="pbtn small ghost" onClick={() => nav('/town/stack-town')}>◀ RUN AWAY</button>
      </div>

      {/* battlefield */}
      <div className={`pbox battle ${fx === 'me-hit' ? 'shake' : ''}`} style={{ padding: 0 }}>
        {/* enemy */}
        <div className="hpcard" style={{ top: '8%', left: '5%' }}>
          <div className="tiny">WILD REQUEST</div>
          <div className="tiny muted" style={{ margin: '6px 0' }}>{q?.request ?? 'GET /???'}</div>
          <div className="hp"><div style={{ width: `${phase === 'won' ? 0 : enemyHp}%` }} /></div>
        </div>
        <motion.div
          className={`fighter ${fx === 'enemy-hit' ? 'flash' : ''}`}
          style={{ top: '14%', right: '12%' }}
          initial={{ x: 200, opacity: 0 }}
          animate={phase === 'won' ? { y: 60, opacity: 0 } : { x: 0, opacity: 1, y: [0, -6, 0] }}
          transition={phase === 'won' ? { duration: 0.6 } : { y: { repeat: Infinity, duration: 1.4 }, x: { type: 'spring' } }}
        >
          <div className="pad" />
          <Sprite data={WILD_REQUEST} scale={7} label="Wild Request" />
        </motion.div>

        {/* you */}
        <motion.div className="fighter" style={{ bottom: '6%', left: '12%' }} initial={{ x: -200 }} animate={{ x: 0 }} transition={{ type: 'spring' }}>
          <div className="pad" />
          <Sprite data={PLAYER} scale={7} label="You" />
        </motion.div>
        <div className="hpcard" style={{ bottom: '10%', right: '5%' }}>
          <div className="tiny">{me?.display_name?.toUpperCase()}</div>
          <div style={{ fontSize: 26, margin: '6px 0 0', color: 'var(--pink)', letterSpacing: 4 }} aria-label={`${hearts} hearts left`}>
            {'♥'.repeat(Math.max(0, hearts))}
            <span className="muted">{'♡'.repeat(HEARTS - Math.max(0, hearts))}</span>
          </div>
          <div className="tiny muted">ROUND {Math.min(round + 1, qs.length)}/{qs.length}</div>
        </div>
      </div>

      {/* text + moves */}
      <div className="pbox cream" style={{ marginTop: 20, minHeight: 170 }}>
        {phase === 'intro' && (
          <>
            <p style={{ fontSize: 28, margin: '0 0 16px' }}>A wild REQUEST appeared! Pick the status code the server would reply with.</p>
            <p style={{ margin: '0 0 16px', color: '#5a5f8a' }}>Get 4 of 6 right to win. You have 3 hearts.</p>
            <button className="pbtn" onClick={() => { sfx.select(); setPhase('choose') }} autoFocus>▶ FIGHT</button>
          </>
        )}

        {phase === 'choose' && q && (
          <>
            <p className="pixel" style={{ fontSize: 12, margin: '0 0 8px' }}>{q.request}</p>
            <p style={{ fontSize: 26, margin: '0 0 16px' }}>{q.situation}</p>
            <div className="moves">
              {MOVES.map((m) => (
                <button key={m.code} className="move" onClick={() => choose(m.code)} disabled={busy}>
                  <b>{m.code}</b> {m.name}
                </button>
              ))}
            </div>
          </>
        )}

        {phase === 'feedback' && result && (
          <>
            <p className="pixel" style={{ fontSize: 14, margin: '0 0 10px', color: result.correct ? '#0a8f6a' : '#c22d4f' }}>
              {result.correct ? "IT'S SUPER EFFECTIVE!" : `MISSED! It was ${result.answer}.`}
            </p>
            <p style={{ fontSize: 26, margin: '0 0 16px' }}>{result.explanation}</p>
            <button className="pbtn" onClick={proceed} autoFocus>▶ NEXT</button>
          </>
        )}

        {phase === 'won' && (
          <>
            <p className="pixel" style={{ fontSize: 14, margin: '0 0 10px', color: '#0a8f6a' }}>THE WILD REQUEST FLED!</p>
            <p style={{ fontSize: 26, margin: '0 0 16px' }}>
              You got {correctCount} of {qs.length} right. 2xx it worked, 4xx fix your request, 5xx it's the server's problem.
            </p>
            <div className="row">
              <button className="pbtn" onClick={() => nav('/town/stack-town')} autoFocus>▶ BACK TO TOWN</button>
              <button className="pbtn ghost" onClick={start}>DUEL AGAIN</button>
            </div>
          </>
        )}

        {phase === 'lost' && (
          <>
            <p className="pixel" style={{ fontSize: 14, margin: '0 0 10px', color: '#c22d4f' }}>YOU'RE OUT OF HEARTS…</p>
            <p style={{ fontSize: 26, margin: '0 0 16px' }}>The Wild Request got away. Check the Status Codes card in your Codex, then try again!</p>
            <button className="pbtn" onClick={start} autoFocus>↻ TRY AGAIN</button>
          </>
        )}
      </div>
    </main>
  )
}
