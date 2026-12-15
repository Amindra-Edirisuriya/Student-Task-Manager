import { useEffect, useState, useRef } from 'react'
import { Maximize, Minimize, Pause, Play, RotateCcw, Timer, Settings2 } from 'lucide-react'
import { readLocal, saveLocal, useWorkspace } from '../tasks'
import { IconButton, Modal } from './UI'
import '../styles/focus.css'

const defaults = { Focus: 25, 'Short break': 5, 'Long break': 15 }
const pad = (n) => String(n).padStart(2, '0')
export default function Focus({ active, navigate }) {
  const { notify } = useWorkspace()
  const [lengths, setLengths] = useState(() => readLocal('durations', defaults))
  const [mode, setMode] = useState('Focus')
  const [remaining, setRemaining] = useState(lengths.Focus * 60)
  const [end, start] = useState(null)
  const [expanded, expand] = useState(false)
  const [settings, edit] = useState(false)
  const panel = useRef(null)
  const time = pad(Math.floor(remaining / 60)) + ':' + pad(remaining % 60)
  function reset(next = mode, durations = lengths) {
    start(null)
    setMode(next)
    setRemaining(durations[next] * 60)
  }
  function toggle() {
    if (end) {
      start(null)
      return
    }
    const seconds = remaining || lengths[mode] * 60
    setRemaining(seconds)
    start(Date.now() + seconds * 1000)
  }
  useEffect(() => {
    if (!end) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setRemaining(left)
      if (!left) {
        start(null)
        notify(mode === 'Focus' ? 'Session complete. Time for a break!' : 'Break complete. Ready to focus?')
      }
    }
    const interval = setInterval(tick, 250)
    return () => clearInterval(interval)
  }, [end, mode, notify])
  useEffect(() => {
    const sync = () => expand(!!document.fullscreenElement)
    const escape = (e) => {
      if (e.key === 'Escape' && !document.fullscreenElement) expand(false)
    }
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  useEffect(() => {
    const close = () => {
      expand(false)
      edit(false)
    }
    window.addEventListener('hashchange', close)
    return () => window.removeEventListener('hashchange', close)
  }, [])
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else if (expanded) expand(false)
    else {
      expand(true)
      panel.current.requestFullscreen?.().catch(() => expand(true))
    }
  }
  if (!active)
    return end || (remaining !== lengths[mode] * 60 && remaining > 0) ? (
      <button className="timer-chip" onClick={() => navigate('focus')}>
        <Timer size={16} />
        {mode} · {time}
        {!end && ' paused'}
      </button>
    ) : null
  return (
    <div className={'focus enter ' + (expanded ? 'expanded' : '')} ref={panel}>
      <div className="focus-tools">
        <IconButton label="Timer settings" disabled={!!end} onClick={() => edit(true)}>
          <Settings2 />
        </IconButton>
        <IconButton label={expanded ? 'Exit fullscreen' : 'Fullscreen focus'} onClick={fullscreen}>
          {expanded ? <Minimize /> : <Maximize />}
        </IconButton>
      </div>
      <div className="focus-box">
        <div className="segmented">
          {Object.keys(lengths).map((label) => (
            <button
              key={label}
              aria-pressed={mode === label}
              onClick={() => {
                if (label !== mode) reset(label)
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="timer" className="digits">
          {time}
        </div>
        <div className="row">
          <button className="secondary" onClick={toggle}>
            {end ? <Pause /> : <Play />}
            {end ? 'Pause' : remaining && remaining !== lengths[mode] * 60 ? 'Resume' : 'Start'}
          </button>
          <IconButton label="Reset timer" onClick={() => reset()}>
            <RotateCcw />
          </IconButton>
        </div>
        <p>
          {remaining === 0
            ? 'Session complete'
            : end
              ? 'Keep this tab open while the timer runs.'
              : 'Choose a session and set distractions aside.'}
        </p>
      </div>
      {settings && (
        <Modal title="Timer settings" close={() => edit(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const next = Object.fromEntries(
                [...new FormData(e.currentTarget)].map(([key, value]) => [key, Number(value)]),
              )
              setLengths(next)
              saveLocal('durations', next)
              reset(mode, next)
              edit(false)
            }}
          >
            {Object.entries(lengths).map(([key, value]) => (
              <label className="field" key={key}>
                {key} (minutes)
                <input type="number" min={1} max={120} name={key} defaultValue={value} required />
              </label>
            ))}
            <p>Saved on this device. Applying changes resets the timer.</p>
            <button className="primary">Save durations</button>
          </form>
        </Modal>
      )}
    </div>
  )
}
