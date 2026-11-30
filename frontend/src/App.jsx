// Routes: which screen shows for which URL.
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { GameProvider, useGame } from './game'
import Hud from './components/Hud'
import Title from './scenes/Title'
import Login from './scenes/Login'
import Intro from './scenes/Intro'
import WorldMap from './scenes/WorldMap'
import StackTown from './scenes/StackTown'
import Duel from './scenes/Duel'
import Codex from './scenes/Codex'
import Radio from './scenes/Radio'
import Card from './scenes/Card'

function Loading() {
  return (
    <div className="screen center">
      <p className="pixel blink" style={{ fontSize: 12 }}>LOADING…</p>
    </div>
  )
}

// Only logged-in players get past this door. New players see the intro first.
function InGame({ children, hud = true }) {
  const { me, loadingMe } = useGame()
  const loc = useLocation()
  if (loadingMe) return <Loading />
  if (!me) return <Navigate to="/login" replace />
  if (!me.intro_done && loc.pathname !== '/intro') return <Navigate to="/intro" replace />
  return (
    <>
      {hud && <Hud />}
      {children}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <GameProvider>
        <div className="crt">
          <div className="stars" />
          <Routes>
            <Route path="/" element={<Title />} />
            <Route path="/login" element={<Login />} />
            <Route path="/radio" element={<Radio />} />
            <Route path="/intro" element={<InGame hud={false}><Intro /></InGame>} />
            <Route path="/map" element={<InGame><WorldMap /></InGame>} />
            <Route path="/town/stack-town" element={<InGame><StackTown /></InGame>} />
            <Route path="/duel" element={<InGame><Duel /></InGame>} />
            <Route path="/codex" element={<InGame><Codex /></InGame>} />
            <Route path="/card" element={<InGame><Card /></InGame>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </GameProvider>
    </BrowserRouter>
  )
}
