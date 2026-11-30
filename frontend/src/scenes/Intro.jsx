// The opening scene: the Professor, your Field Kit, and Echo hatching.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../api'
import DialogBox from '../components/DialogBox'
import { useGame } from '../game'
import { sfx } from '../sound'
import { ECHO, EGG, PROFESSOR, Sprite } from '../sprites'

const KIT = [
  { icon: '>_', name: 'Terminal', desc: 'Send real requests with curl.' },
  { icon: '🔒', name: '.env Vault', desc: 'Where every secret lives.' },
  { icon: '✉', name: 'Postman Satchel', desc: 'Requests, point and click.' },
]

export default function Intro() {
  const { me, refreshMe, pullEvents } = useGame()
  const nav = useNavigate()
  const [scene, setScene] = useState('prof')
  const [finishing, setFinishing] = useState(false)
  const P = 'PROF. REV'
  const name = me?.display_name ?? 'there'

  const lines = [
    { speaker: P, text: 'Hello there! Welcome to the world of Forward Deployed Engineering!', show: 'prof' },
    { speaker: P, text: 'My name is Rev. People around here call me the FDE Professor.', show: 'prof' },
    { speaker: P, text: 'This world is full of clients, calls, APIs and voice agents. Some people build them. Some people sell them.', show: 'prof' },
    { speaker: P, text: 'And some, like you, go out into the field and make them work for real clients. We call them Forward Deployed Engineers.', show: 'prof' },
    { speaker: P, text: `Ah, ${name}! RevRag's newest FDE. I've been expecting you.`, show: 'prof' },
    { speaker: P, text: "Before you set out, you'll need a Field Kit. Here you go!", show: 'kit' },
    { speaker: P, text: 'Rule number one: secrets go in the .env Vault. Never in code, never in GitHub, never in AI chats or screenshots. I WILL check.', show: 'kit' },
    { speaker: P, text: 'Oh! And somebody has been waiting to meet you…', show: 'egg' },
    { speaker: P, text: '…!', show: 'hatch' },
    { speaker: P, text: "This is Echo, a baby voice agent. Right now Echo can only listen. It only has Ears: that's speech-to-text.", show: 'echo' },
    { speaker: P, text: 'As you learn, Echo will grow a Brain, and then a Mouth. Ears → Brain → Mouth. That is how every voice agent works.', show: 'echo' },
    { speaker: P, text: `Your journey starts in Stack Town, where every app is a restaurant. Go on, ${name}. RevRag's clients are waiting!`, show: 'echo' },
  ]

  const finish = async () => {
    if (finishing) return
    setFinishing(true)
    await api('/me/intro', { method: 'POST' })
    await refreshMe()
    nav('/map')
    setTimeout(pullEvents, 400)
  }

  return (
    <main className="screen" style={{ display: 'grid', gridTemplateRows: '1fr auto', minHeight: '100vh' }}>
      <section
        style={{
          position: 'relative',
          display: 'grid',
          placeItems: 'center',
          background: 'linear-gradient(180deg, transparent 0 62%, #2b2f5e 62% 100%)',
          overflow: 'hidden',
        }}
      >
        {/* lab floor tiles */}
        <div
          style={{
            position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%',
            background: 'repeating-linear-gradient(90deg, transparent 0 46px, rgba(0,0,0,0.18) 46px 50px), repeating-linear-gradient(0deg, transparent 0 46px, rgba(0,0,0,0.18) 46px 50px)',
          }}
        />
        <button
          className="pbtn small ghost"
          style={{ position: 'absolute', top: 16, right: 16, zIndex: 3 }}
          onClick={finish}
        >
          SKIP ▶▶
        </button>
        <div className="row" style={{ gap: 40, alignItems: 'flex-end', position: 'relative', zIndex: 2, marginTop: 40 }}>
          <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }}>
            <Sprite data={PROFESSOR} scale={9} label="Professor Rev" />
          </motion.div>

          <AnimatePresence mode="wait">
            {scene === 'kit' && (
              <motion.div key="kit" className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', maxWidth: 480 }} exit={{ opacity: 0 }}>
                {KIT.map((k, idx) => (
                  <motion.div
                    key={k.name}
                    className="pbox"
                    style={{ padding: 12, textAlign: 'center' }}
                    initial={{ y: -80, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: idx * 0.35, type: 'spring' }}
                    onAnimationStart={() => setTimeout(sfx.xp, idx * 350)}
                  >
                    <div className="pixel gold" style={{ fontSize: 22 }}>{k.icon}</div>
                    <div className="tiny" style={{ margin: '8px 0 4px' }}>{k.name}</div>
                    <div className="muted" style={{ fontSize: 17 }}>{k.desc}</div>
                  </motion.div>
                ))}
              </motion.div>
            )}
            {scene === 'egg' && (
              <motion.div
                key="egg"
                animate={{ rotate: [0, -12, 12, -12, 12, 0] }}
                transition={{ repeat: Infinity, duration: 1.2, repeatDelay: 0.4 }}
                exit={{ scale: 1.6, opacity: 0, filter: 'brightness(4)' }}
              >
                <Sprite data={EGG} scale={9} label="A mysterious egg" />
              </motion.div>
            )}
            {(scene === 'hatch' || scene === 'echo') && (
              <motion.div key="echo" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200 }}>
                <Sprite data={ECHO[1]} scale={10} className="bob" label="Echo" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
      <div style={{ padding: '28px 16px 24px', maxWidth: 900, width: '100%', margin: '0 auto' }}>
        <DialogBox
          lines={lines}
          onLine={(i) => {
            const show = lines[i].show
            if (show === 'hatch') sfx.evolve()
            setScene(show)
          }}
          onDone={finish}
        />
      </div>
    </main>
  )
}
