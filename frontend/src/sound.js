// Chiptune sound effects, generated in the browser (no audio files needed).

let ctx = null
let muted = false
try {
  muted = localStorage.getItem('fd_muted') === '1'
} catch {
  /* ignore */
}

export const isMuted = () => muted
export function setMuted(m) {
  muted = m
  try {
    localStorage.setItem('fd_muted', m ? '1' : '0')
  } catch {
    /* ignore */
  }
}

function tone(freq, start, dur, { type = 'square', vol = 0.06 } = {}) {
  if (muted) return
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
    const t = ctx.currentTime + start
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    gain.gain.setValueAtTime(vol, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  } catch {
    /* audio not available */
  }
}

const seq = (notes, step = 0.09, opts) => notes.forEach((f, i) => f && tone(f, i * step, step * 1.1, opts))

export const sfx = {
  blip: () => tone(880, 0, 0.03, { vol: 0.025 }),
  select: () => seq([660, 990], 0.05),
  back: () => seq([520, 390], 0.05),
  hit: () => seq([200, 120], 0.06, { type: 'sawtooth', vol: 0.05 }),
  correct: () => seq([523, 659, 784], 0.07),
  wrong: () => seq([300, 220, 150], 0.1, { type: 'triangle', vol: 0.09 }),
  xp: () => seq([784, 1047], 0.06),
  levelUp: () => seq([523, 659, 784, 1047, 0, 784, 1047], 0.09),
  badge: () => seq([392, 523, 659, 784, 659, 784, 1047, 0, 1047], 0.11),
  evolve: () => seq([262, 330, 392, 523, 392, 523, 659, 784, 1047], 0.12, { type: 'triangle', vol: 0.1 }),
  radio: () => seq([1200, 0, 1200, 1500], 0.05, { vol: 0.03 }),
}
