// New Game (register) or Continue (log in).
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { api } from '../api'
import { useGame } from '../game'
import { sfx } from '../sound'

export default function Login() {
  const [mode, setMode] = useState('new')
  const [form, setForm] = useState({ display_name: '', username: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { login } = useGame()
  const nav = useNavigate()

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const body = mode === 'new' ? form : { username: form.username, password: form.password }
      const { token } = await api(mode === 'new' ? '/auth/register' : '/auth/login', { method: 'POST', body })
      const me = await login(token)
      sfx.correct()
      nav(me?.intro_done ? '/map' : '/intro')
    } catch (err) {
      sfx.wrong()
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="screen center" style={{ padding: 16 }}>
      <motion.form
        className="pbox"
        style={{ width: '100%', maxWidth: 440 }}
        onSubmit={submit}
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
      >
        <div className="row" style={{ marginBottom: 8 }}>
          {[
            ['new', 'NEW GAME'],
            ['continue', 'CONTINUE'],
          ].map(([m, label]) => (
            <button
              key={m}
              type="button"
              className={`pbtn small ${mode === m ? '' : 'ghost'}`}
              onClick={() => {
                sfx.select()
                setMode(m)
                setError('')
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === 'new' && (
          <>
            <label className="label" htmlFor="dn">WHAT'S YOUR NAME, FDE?</label>
            <input id="dn" className="input" value={form.display_name} onChange={set('display_name')} maxLength={16} required autoFocus />
          </>
        )}
        <label className="label" htmlFor="un">USERNAME</label>
        <input id="un" className="input" value={form.username} onChange={set('username')} autoComplete="username" required minLength={3} maxLength={20} />
        <label className="label" htmlFor="pw">PASSWORD</label>
        <input
          id="pw"
          className="input"
          type="password"
          value={form.password}
          onChange={set('password')}
          autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
          required
          minLength={6}
        />
        {mode === 'new' && <p className="muted" style={{ margin: '8px 0 0', fontSize: 18 }}>6+ characters. Stored as a scrypt hash, never as plain text.</p>}
        {error && <p className="err">✖ {error}</p>}
        <button className="pbtn" style={{ marginTop: 20, width: '100%' }} disabled={busy}>
          {busy ? '…' : mode === 'new' ? '▶ BEGIN YOUR JOURNEY' : '▶ CONTINUE'}
        </button>
      </motion.form>
    </main>
  )
}
