import {useEffect, useState, useRef} from 'react'
import {FlaskConical} from 'lucide-react'
import type {Data} from './model'

export function LiveDemo({data}: {data: Data}) {
  const demo = data.demo
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [previous, setPrevious] = useState<number>()
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!pending) return
    if (demo?.started !== previous) {
      setPending(false)
      return
    }
    const timer = setTimeout(() => {
      setPending(false)
      setError('No response')
    }, 6500)
    return () => clearTimeout(timer)
  }, [pending, previous, demo?.started])

  if (data.mode !== 'LIVE' || !demo) return null
  const running = pending || demo.state === 'running'
  const peak = demo.peak

  async function start() {
    dialog.current?.close()
    setPrevious(demo?.started)
    setPending(true)
    setError('')
    try {
      const res = await fetch('/api/v1/demo/alpha', {
        method: 'POST',
        headers: {'X-Confirm-Lab': 'alpha-v1'},
        signal: AbortSignal.timeout(4000),
      })
      if (!res.ok) throw Error()
    } catch {
      setPending(false)
      setError('Start failed')
    }
  }

  return (
    <div className="demo">
      <button className="demoBtn" disabled={running || !demo.available} onClick={() => dialog.current?.showModal()}>
        <FlaskConical size={15} />
        {running ? 'Running…' : demo.cooldown ? 'Retry ' + demo.cooldown + 's' : demo.available ? 'Run live demo' : 'Waiting…'}
      </button>
      <span className="demoMeta" aria-live="polite">
        {running
          ? 'Testing alpha…'
          : error || (peak ? `Peak ${peak.score}/100` : '')}
      </span>
      <dialog ref={dialog} aria-labelledby="confirm-title">
        <h2 id="confirm-title">Run live demo on alpha?</h2>
        <p>Writes and renames one temporary file in alpha, then cleans it up. No container is paused.</p>
        <div className="actions">
          <button onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="primary" onClick={start}>
            Start test
          </button>
        </div>
      </dialog>
    </div>
  )
}
