// A classic RPG text box: types each line out letter by letter.
// Click, Space or Enter: finish the line, then go to the next one.
import { useCallback, useEffect, useState } from 'react'
import { sfx } from '../sound'

export default function DialogBox({ lines, onDone, onLine, cream = true, style }) {
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(0)
  const line = lines[i]
  const full = line?.text ?? ''
  const typing = shown < full.length

  useEffect(() => {
    setShown(0)
    onLine?.(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, full])

  useEffect(() => {
    if (!typing) return
    const t = setTimeout(() => {
      setShown((s) => s + 1)
      if (shown % 3 === 0) sfx.blip()
    }, 22)
    return () => clearTimeout(t)
  }, [shown, typing])

  const advance = useCallback(() => {
    if (typing) return setShown(full.length)
    if (i < lines.length - 1) {
      sfx.select()
      setI(i + 1)
    } else onDone?.()
  }, [typing, full.length, i, lines.length, onDone])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
        e.preventDefault() // also stops Enter from re-clicking whatever button still has focus
        advance()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [advance])

  if (!line) return null
  return (
    <div
      className={`pbox dialog ${cream ? 'cream' : ''}`}
      style={style}
      onClick={advance}
      role="button"
      tabIndex={0}
      aria-label="Continue dialog"
      aria-live="polite"
    >
      {line.speaker && <span className="speaker">{line.speaker}</span>}
      <div style={{ paddingTop: line.speaker ? 6 : 0 }}>{full.slice(0, shown)}</div>
      {!typing && <span className="next blink">▼</span>}
    </div>
  )
}
