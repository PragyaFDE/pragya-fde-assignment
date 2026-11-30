// Game state shared by every screen: the logged-in player, and the reward
// animations (XP toasts, level up, badges, Echo evolving).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api, hasToken, setToken } from './api'
import { sfx } from './sound'
import { ECHO, ECHO_STAGE_NAME, Sprite, echoStage } from './sprites'

const GameCtx = createContext(null)
export const useGame = () => useContext(GameCtx)

export function GameProvider({ children }) {
  const [me, setMe] = useState(null)
  const [loadingMe, setLoadingMe] = useState(hasToken())
  const [toasts, setToasts] = useState([])
  const [overlays, setOverlays] = useState([]) // big celebrations, shown one at a time
  const toastId = useRef(0)

  const refreshMe = useCallback(async () => {
    if (!hasToken()) {
      setMe(null)
      setLoadingMe(false)
      return null
    }
    try {
      const data = await api('/me')
      setMe(data)
      return data
    } catch {
      setMe(null)
      return null
    } finally {
      setLoadingMe(false)
    }
  }, [])

  const toast = useCallback((text, kind = 'xp') => {
    const id = ++toastId.current
    setToasts((t) => [...t, { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  // Ask the backend "what did I just earn?" and turn each event into an animation.
  const pullEvents = useCallback(async () => {
    if (!hasToken()) return
    let events = []
    try {
      events = await api('/me/events')
    } catch {
      return
    }
    if (!events.length) return
    const big = []
    for (const e of events) {
      const p = e.payload
      if (e.kind === 'xp') {
        toast(`+${p.amount} XP · ${p.reason}`)
        sfx.xp()
      } else if (e.kind === 'codex') {
        toast(`📖 Codex: ${p.title}`, 'codex')
      } else if (e.kind === 'level_up') {
        big.push({ kind: 'level_up', ...p })
        if (echoStage(p.level) > echoStage(p.level - 1)) big.push({ kind: 'evolve', stage: echoStage(p.level) })
      } else if (e.kind === 'badge') {
        big.unshift({ kind: 'badge', ...p })
      }
    }
    if (big.length) setOverlays((o) => [...o, ...big])
    refreshMe()
  }, [refreshMe, toast])

  useEffect(() => {
    refreshMe()
  }, [refreshMe])

  // Poll every few seconds, so rewards from curl (outside the browser) show up too.
  useEffect(() => {
    if (!me) return
    const t = setInterval(pullEvents, 4000)
    return () => clearInterval(t)
  }, [me, pullEvents])

  const login = useCallback(
    async (token) => {
      setToken(token)
      return refreshMe()
    },
    [refreshMe],
  )

  const logout = useCallback(() => {
    setToken(null)
    setMe(null)
  }, [])

  const dismiss = () => setOverlays((o) => o.slice(1))

  return (
    <GameCtx.Provider value={{ me, loadingMe, refreshMe, pullEvents, login, logout, toast }}>
      {children}
      <div className="toasts" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              className={`toast ${t.kind}`}
              initial={{ x: 80, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 80, opacity: 0 }}
              transition={{ type: 'tween', duration: 0.2 }}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>{overlays[0] && <Celebration key={JSON.stringify(overlays[0])} o={overlays[0]} onDone={dismiss} />}</AnimatePresence>
    </GameCtx.Provider>
  )
}

function Celebration({ o, onDone }) {
  const [evolved, setEvolved] = useState(false)
  useEffect(() => {
    if (o.kind === 'badge') sfx.badge()
    if (o.kind === 'level_up') sfx.levelUp()
    if (o.kind === 'evolve') {
      sfx.evolve()
      const t = setTimeout(() => setEvolved(true), 2200)
      return () => clearTimeout(t)
    }
  }, [o])

  return (
    <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onDone}>
      <motion.div
        className="pbox celebrate"
        style={{ position: 'relative' }}
        initial={{ scale: 0.6 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rays" />
        {o.kind === 'badge' && (
          <>
            <h2>BADGE EARNED!</h2>
            <motion.div className="medal earned big" initial={{ rotateY: 0 }} animate={{ rotateY: 720 }} transition={{ duration: 1.2 }}>
              ★
            </motion.div>
            <p className="pixel" style={{ fontSize: 13 }}>{o.name}</p>
            <p className="muted">You can see it on your FDE Card.</p>
          </>
        )}
        {o.kind === 'level_up' && (
          <>
            <h2>LEVEL UP!</h2>
            <motion.p className="pixel gold" style={{ fontSize: 40, margin: '10px 0' }} initial={{ y: 30 }} animate={{ y: 0 }}>
              Lv.{o.level}
            </motion.p>
            <p className="pixel" style={{ fontSize: 12 }}>You are now a {o.title}</p>
          </>
        )}
        {o.kind === 'evolve' && (
          <>
            <h2>{evolved ? 'ECHO EVOLVED!' : 'What? Echo is evolving!'}</h2>
            <div className="center" style={{ height: 140 }}>
              <motion.div
                animate={evolved ? { scale: 1, filter: 'brightness(1)' } : { scale: [1, 1.15, 1, 1.15, 1], filter: ['brightness(1)', 'brightness(3)', 'brightness(1)', 'brightness(3)', 'brightness(1)'] }}
                transition={{ duration: evolved ? 0.3 : 2.2 }}
              >
                <Sprite data={ECHO[evolved ? o.stage : o.stage - 1]} scale={10} label="Echo" />
              </motion.div>
            </div>
            {evolved && (
              <p>
                {o.stage === 2
                  ? 'Echo grew a Brain! Now it can think about what it hears: that\'s the LLM.'
                  : 'Echo grew a Mouth! Now it can talk back: that\'s text-to-speech.'}
                <br />
                <span className="muted">{ECHO_STAGE_NAME[o.stage]}</span>
              </p>
            )}
          </>
        )}
        <button className="pbtn" style={{ marginTop: 16 }} onClick={onDone} autoFocus>
          Continue
        </button>
      </motion.div>
    </motion.div>
  )
}
