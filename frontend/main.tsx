import {useState, useEffect, useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {
  LayoutDashboard,
  Boxes,
  Bell,
  History,
  Settings,
  ShieldCheck,
  Menu,
  Search,
  Accessibility,
  X,
  ArrowUpRight,
  ChevronRight,
  Activity,
  Cpu,
  MemoryStick,
  Radio,
  Check,
  Play,
  Download,
} from 'lucide-react'
import type {Row, Data} from './model'
import {sum} from './model'
import {route, routes, cases, useFeed, clock, number, rowKey, gaugeReading} from './feed'
import {Gauge, Spark, Bars, Donut} from './Charts'
import {LiveDemo} from './LiveDemo'
import heroDistrict from './assets/hero-district.png'
import bgWireframe from './assets/bg-wireframe.jpg'
import './style.css'

const icons = [LayoutDashboard, Boxes, Bell, History, Settings]
const workers = ['alpha', 'beta', 'gamma']
const ops = ['Open', 'Write', 'Rename', 'Delete']
const go = (i: number) => {
  location.hash = routes[i]
}
const time = (r: Row) => (r.second ? '+' + r.second + 's' : clock(r.timestamp))

function State({label}: {label: string}) {
  return (
    <span className="state" data-label={label}>
      <i />
      {label}
    </span>
  )
}

function Facts({obj}: {obj: object}) {
  return (
    <dl>
      {Object.entries(obj).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{typeof v === 'boolean' ? (v ? 'Yes' : 'No') : typeof v === 'number' ? number(v) : String(v ?? '—')}</dd>
        </div>
      ))}
    </dl>
  )
}

function Results() {
  const [d, set] = useState<Data>()
  useEffect(() => {
    let ok = true
    fetch('/api/v1/benchmarks', {signal: AbortSignal.timeout(4000)})
      .then(r => r.json())
      .then(j => {
        if (ok) set(j)
      })
      .catch(() => {
        if (ok) set({mode: 'DEGRADED'})
      })
    return () => {
      ok = false
    }
  }, [])
  if (!d) return <p className="emptyMsg">Loading results…</p>
  const labels: Record<string, string> = {
    collectorCorePct: 'Collector CPU (%)',
    collectorRSSMiB: 'Collector RAM (MiB)',
    hostBusyPct: 'Host CPU (%)',
    workersCorePct: 'Workers CPU (%)',
    workersMiB: 'Workers RAM (MiB)',
  }
  const exp = d.experiment,
    bench = d.benchmarks
  return (
    <div className="pair">
      <section>
        <h2>Lab performance</h2>
        {exp ? (
          <>
            <small>{String(exp.pairs)} paired runs</small>
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>Off</th>
                  <th>On</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(labels).map(([k, label]) => {
                  const v = exp[k] as {on: number; off: number}
                  return (
                    v && (
                      <tr key={k}>
                        <td>{label}</td>
                        <td>{v.off.toFixed(2)}</td>
                        <td>{v.on.toFixed(2)}</td>
                      </tr>
                    )
                  )
                })}
              </tbody>
            </table>
            <Facts obj={{'Pause (ms)': exp['pause ms'], 'Resume (ms)': exp['resume ms']}} />
          </>
        ) : (
          <p className="emptyMsg">No lab results.</p>
        )}
      </section>
      <section>
        <h2>Replay accuracy</h2>
        {bench && Object.keys(bench).length ? (
          <Facts
            obj={Object.fromEntries(
              Object.entries(bench)
                .filter(([k, v]) => typeof v === 'number' && k !== 'timestamp')
                .map(([k, v]) => [
                  ({TP: 'True positives', FP: 'False positives', TN: 'True negatives', FN: 'Missed'} as Record<string, string>)[k] ?? k,
                  ['precision', 'recall', 'false positive rate'].includes(k) ? number(Number(v) * 100) + '%' : v,
                ]),
            )}
          />
        ) : (
          <p className="emptyMsg">No replay results.</p>
        )}
      </section>
    </div>
  )
}

function App() {
  const [scenario, setScenario] = useState(''),
    [page, P] = useState(route),
    [expanded, E] = useState(false)
  const [motion, M] = useState(() =>
    localStorage.getItem('motion') ? localStorage.motion === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [target, T] = useState(''),
    [q, Q] = useState(''),
    [searching, S] = useState(false)

  useEffect(() => {
    const fn = () => {
      P(route())
      E(false)
      window.scrollTo(0, 0)
    }
    addEventListener('hashchange', fn)
    return () => removeEventListener('hashchange', fn)
  }, [])

  const choices = [...routes, ...(scenario ? ['fixture-a'] : workers)].filter(n => n.toLowerCase().includes(q.trim().toLowerCase()))
  function choose(n: string) {
    if (!n) return
    S(false)
    Q('')
    T(routes.includes(n) ? '' : n)
    go(routes.includes(n) ? routes.indexOf(n) : 1)
  }

  return (
    <div className={motion ? 'still' : ''}>
      <div className="backdrop" style={{backgroundImage: `url(${bgWireframe})`}} aria-hidden="true" />
      <Workspace
        key={scenario}
        {...{scenario, page, expanded, E, motion, M, target, T, q, Q, searching, S, choices, choose}}
        change={s => {
          T('')
          setScenario(s)
          go(0)
        }}
      />
    </div>
  )
}

type Props = {
  scenario: string
  page: number
  expanded: boolean
  E: (x: boolean) => void
  motion: boolean
  M: (x: boolean) => void
  target: string
  T: (x: string) => void
  q: string
  Q: (x: string) => void
  searching: boolean
  S: (x: boolean) => void
  choices: string[]
  choose: (x: string) => void
  change: (s: string) => void
}

function Workspace({scenario, page, expanded, E, motion, M, target, T, q, Q, searching, S, choices, choose, change}: Props) {
  const {data: d, history, stream} = useFeed(scenario, page)
  const [pin, pick] = useState(''),
    [sample, select] = useState(scenario || 'suspicious'),
    [reviewed, review] = useState<string[]>([])
  const [filter, F] = useState('All'),
    [proc, query] = useState(''),
    [version, V] = useState('')
  const pop = useRef<HTMLDivElement>(null)

  useEffect(() => {
    pick('')
    F('All')
    query('')
  }, [page])
  useEffect(() => {
    if (pin) pop.current?.focus()
  }, [pin])

  const replay = !!scenario,
    live = d.mode === 'LIVE',
    loading = d.mode === 'Loading'
  const cs = d.containers ?? [],
    rows = d.rows ?? [],
    alerts = [...(d.incidents ?? [])].reverse(),
    threshold = d.policy?.threshold ?? 65
  const open = alerts.filter(r => !reviewed.includes(rowKey(r)))
  const watched = target || cs[0]?.name || '',
    worker = cs.find(c => c.name === watched)
  const selected = cs.find(c => c.name === pin)
  const current = (n: string) => rows.filter(r => r.source === n).at(-1)
  const state = (n: string) => {
    const c = cs.find(x => x.name === n)
    return !c
      ? loading
        ? 'Loading'
        : 'Offline'
      : c.paused
        ? 'Paused'
        : replay
          ? 'Replay'
          : current(n)?.alert
            ? current(n)?.demo
              ? 'Demo'
              : 'Alert'
            : current(n)?.ready
              ? 'Running'
              : 'Learning'
  }
  const risk = current(pin)
  const {score: peak, label, danger} = gaugeReading(d, history)
  const scoped = alerts.filter(r => !target || r.source === target),
    shown = scoped.filter(r => filter === 'All' || (filter === 'Reviewed') === reviewed.includes(rowKey(r)))
  const log = history
    .flat()
    .filter(r => !target || r.source === target)
    .reverse()
  const calls = (d.processes ?? []).filter(r => r.container === watched && String(r.command + ' ' + r.pid).toLowerCase().includes(proc.toLowerCase()))
  const backups = d.snapshots ?? [],
    backup = backups.find(v => v.version === version) ?? backups[0]
  const total = cs.length && cs.every(c => c.completed) ? cs.reduce((a, c) => a + c.completed![1], 0) : undefined
  const names = replay ? ['fixture-a'] : workers

  function evidence(n: string) {
    T(n)
    F('All')
    go(2)
  }

  function incident(r: Row) {
    const k = rowKey(r),
      done = reviewed.includes(k)
    return (
      <div className="incident" key={k}>
        <div className="split">
          <b>
            {r.source} · {r.demo ? 'Demo' : replay ? 'Replay' : 'Alert'}
          </b>
          <strong className={!replay && !r.demo ? 'red' : ''}>{r.score}/100</strong>
        </div>
        <small>
          {time(r)} · {number(r.writes)} writes/s · {number(r.mutations)} changes/s
        </small>
        {page === 2 && (
          <div className="split" style={{marginTop: 6}}>
            <small>Baseline {number(r.baseline)}/s{r.canary ? ' · Canary changed' : ''}</small>
            <button onClick={() => review(done ? reviewed.filter(x => x !== k) : [...reviewed, k])}>
              {done ? 'Reopen' : 'Mark reviewed'}
            </button>
          </div>
        )}
      </div>
    )
  }

  function metric(label: string, v: string, I: typeof Cpu) {
    return (
      <div className="metric">
        <small>
          <I size={14} />
          {label}
        </small>
        <strong>{v}</strong>
      </div>
    )
  }

  return (
    <>
      <header>
        <div className="brand">
          <ShieldCheck size={24} />
          KernelShield
        </div>
        <div
          className="search"
          onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget)) S(false)
          }}>
          <Search size={15} />
          <input
            value={q}
            aria-label="Search"
            placeholder="Search pages and containers"
            onFocus={() => S(true)}
            onChange={e => {
              Q(e.target.value)
              S(true)
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') choose(choices[0])
              if (e.key === 'Escape') S(false)
            }}
          />
          {searching && (
            <div className="results">
              {choices.map(n => (
                <button key={n} onClick={() => choose(n)}>
                  {n}
                </button>
              ))}
              {!choices.length && <small style={{padding: '6px 10px', display: 'block'}}>No matches</small>}
            </div>
          )}
        </div>
        <State label={d.mode} />
        <button
          className="motionBtn"
          aria-label="Reduce motion"
          aria-pressed={motion}
          onClick={() => {
            M(!motion)
            localStorage.motion = motion ? 'on' : 'off'
          }}>
          <Accessibility size={16} />
          <span>Motion {motion ? 'off' : 'on'}</span>
          {motion && <Check size={13} />}
        </button>
      </header>

      <nav className={expanded ? 'expanded' : ''} aria-label="Primary">
        <button aria-expanded={expanded} aria-label="Toggle menu" onClick={() => E(!expanded)}>
          <Menu size={20} />
          {expanded && 'Menu'}
        </button>
        {routes.map((n, i) => {
          const Icon = icons[i]
          return (
            <a
              key={n}
              href={'#' + n}
              aria-label={n}
              title={n}
              aria-current={page === i ? 'page' : undefined}
              onClick={() => {
                E(false)
                T('')
              }}>
              <Icon size={20} />
              {expanded && n}
            </a>
          )
        })}
      </nav>

      <main>
        {replay && (
          <div className="notice">
            <span>Replay · {scenario} · Synthetic data</span>
            <button onClick={() => change('')}>Exit replay</button>
          </div>
        )}
        {d.reason && <div className="notice">{d.reason}</div>}
        {live && stream !== 'Connected' && <div className="notice">Stream {stream.toLowerCase()} · Polling API</div>}

        {page !== 0 && (
          <div className="pageHeader">
            <h1>{routes[page]}</h1>
            {page === 1 && (
              <div className="tabs">
                {cs.map(c => (
                  <button
                    key={c.name}
                    aria-pressed={watched === c.name}
                    onClick={() => {
                      T(c.name)
                      query('')
                    }}>
                    {c.name}
                    <State label={state(c.name)} />
                  </button>
                ))}
              </div>
            )}
            {page === 2 && (
              <div className="tabs">
                <select aria-label="Container" value={target} onChange={e => T(e.target.value)}>
                  <option value="">All containers</option>
                  {names.map(n => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <select aria-label="Review status" value={filter} onChange={e => F(e.target.value)}>
                  {['All', 'Open', 'Reviewed'].map(n => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <a
                  className="btn"
                  aria-disabled={!shown.length && !log.length}
                  download="kernelshield.json"
                  href={
                    shown.length || log.length
                      ? 'data:application/json;charset=utf-8,' +
                        encodeURIComponent(JSON.stringify({mode: d.mode, scenario, filter, target, alerts: shown, activity: log}, null, 2))
                      : undefined
                  }>
                  <Download size={14} />
                  Export
                </a>
              </div>
            )}
          </div>
        )}

        {page === 0 && (
          <>
            <div className="layout">
              <div className="primaryCol">
                <div
                  className={'district' + (pin ? ' active' : '')}
                  onKeyDown={e => {
                    if (e.key === 'Escape') pick('')
                  }}>
                  <img src={heroDistrict} alt="Protected kernel dome linked to alpha, beta, and gamma container pods" onClick={() => pick('')} />
                  <button className="kernel" onClick={() => go(4)}>
                    Kernel
                  </button>
                  {names.map((n, i) => (
                    <button
                      className={'pin p' + i}
                      key={n}
                      aria-expanded={pin === n}
                      disabled={!cs.some(c => c.name === n)}
                      onClick={() => pick(n === pin ? '' : n)}>
                      <b>{n}</b>
                      {cs.some(c => c.name === n) && <State label={state(n)} />}
                    </button>
                  ))}
                  {selected && (
                    <div className={'popup ' + (pin === 'alpha' || replay ? 'right' : '')} tabIndex={-1} role="dialog" aria-label={pin + ' details'} ref={pop}>
                      <div className="split popupHead">
                        <div className="split" style={{gap: 10}}>
                          <h2>{pin}</h2>
                          <State label={state(pin)} />
                        </div>
                        <button aria-label="Close details" onClick={() => pick('')}>
                          <X size={15} />
                        </button>
                      </div>
                      <div className="split">
                        <b>Risk {risk?.ready ? risk.score : '—'} / 100</b>
                        <small>Alert at {threshold}</small>
                      </div>
                      <small>{number(risk?.writes)} writes/s</small>
                      <Spark values={history.flat().filter(r => r.source === pin).map(r => r.writes)} />
                      <button className="accent" onClick={() => evidence(pin)}>
                        View evidence
                        <ArrowUpRight size={14} />
                      </button>
                    </div>
                  )}

                  <div className="controls">
                    {!replay && <LiveDemo data={d} />}
                    <select value={sample} aria-label="Replay scenario" onChange={e => select(e.target.value)}>
                      {cases.map(v => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                    <button className="primary" onClick={() => change(sample)} disabled={sample === scenario}>
                      <Play size={14} />
                      {replay ? 'Switch replay' : 'Run replay'}
                    </button>
                  </div>
                </div>

                <section className="steps" aria-label="Workflow steps">
                  {['Detect', 'Score', 'Isolate', 'Verify recovery'].map((n, i) => (
                    <div key={n} style={{display: 'contents'}}>
                      {i > 0 && <span className="stepSep" aria-hidden="true" />}
                      <button
                        onClick={() => {
                          T('')
                          go([2, 2, 1, 3][i])
                        }}>
                        {n}
                      </button>
                    </div>
                  ))}
                </section>
              </div>

              <div className="side">
                <section>
                  <div className="split">
                    <h2>Overview</h2>
                    <small>{loading ? 'Loading…' : replay ? 'Replay' : live ? clock(d.timestamp) : 'Offline'}</small>
                  </div>
                  <div className="stats">
                    {metric('Successful writes', number(total), Activity)}
                    {metric('Open alerts', live || d.mode === 'REPLAY' ? String(open.length) : '—', Bell)}
                    <div className={'metric gauge ' + (danger ? 'red' : '')}>
                      <small>{label}</small>
                      <Gauge risk={peak} threshold={threshold} />
                      <b>{peak ?? '—'}</b>
                    </div>
                    {metric('Collector CPU', d.collector ? d.collector.cpuCorePercent.toFixed(2) + '%' : '—', Cpu)}
                    {metric('Memory', d.collector ? number(d.collector.rssKiB / 1024) + ' MiB' : '—', MemoryStick)}
                    {metric('Event loss', String(sum(cs, 'lost')), Radio)}
                  </div>
                </section>

                <section className="recent">
                  <div className="split">
                    <h2>Recent alerts</h2>
                    <button onClick={() => evidence('')}>
                      View all
                      <ArrowUpRight size={14} />
                    </button>
                  </div>
                  {alerts.slice(0, 3).map(incident)}
                  {!alerts.length && (
                    <p className="emptyMsg">{loading ? 'Loading…' : d.reason ? 'Connect the collector to see alerts.' : 'No alerts recorded.'}</p>
                  )}
                </section>
              </div>
            </div>

            <div className="bottom">
              <Donut data={d} />
              <Bars history={history} />
            </div>
          </>
        )}

        {page === 1 && (
          <>
            {worker ? (
              <>
                <div className="pair">
                  <section>
                    <div className="split">
                      <h2>Container details</h2>
                      <State label={state(worker.name)} />
                    </div>
                    <Facts
                      obj={{
                        Name: worker.name,
                        Identity: worker.identity,
                        PID: worker.pid,
                        Cgroup: worker.cg,
                        Bytes: worker.bytes,
                        Delivered: worker.sent,
                        Dropped: worker.lost,
                      }}
                    />
                    <span className="subtleNote">VMware lab alerts trigger auto-pause. Resume in Terminal.</span>
                  </section>
                  <section>
                    <h2>System calls</h2>
                    {worker.attempts ? (
                      <table>
                        <thead>
                          <tr>
                            <th>Operation</th>
                            <th>Attempts</th>
                            <th>Successful</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ops.map((n, i) => (
                            <tr key={n}>
                              <td>{n}</td>
                              <td>{number(worker.attempts?.[i])}</td>
                              <td>{number(worker.completed?.[i])}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="emptyMsg">No counters in replay.</p>
                    )}
                    <button className="subAction" onClick={() => evidence(worker.name)}>
                      View evidence
                      <ArrowUpRight size={14} />
                    </button>
                  </section>
                </div>
                <section>
                  <div className="split">
                    <h2>Processes</h2>
                    <input aria-label="Filter processes" placeholder="Filter command or PID" value={proc} onChange={e => query(e.target.value)} />
                  </div>
                  {calls.length ? (
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            {['Command', 'PID', 'Start (ns)', 'Operation', 'Result'].map(n => (
                              <th key={n}>{n}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {[...calls].reverse().map((r, i) => (
                            <tr key={i}>
                              <td>{r.command}</td>
                              <td>{r.pid}</td>
                              <td>{r.start_ns}</td>
                              <td>{ops[+r.category]}</td>
                              <td>{r.result}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="emptyMsg">No matching process samples.</p>
                  )}
                </section>
              </>
            ) : (
              <section>
                <p className="emptyMsg">{loading ? 'Loading…' : 'No connected containers.'}</p>
              </section>
            )}
          </>
        )}

        {page === 2 && (
          <div className="pair">
            <section>
              <h2>Incidents · {shown.length}</h2>
              {shown.map(incident)}
              {!shown.length && <p className="emptyMsg">No matching alerts.</p>}
              <span className="subtleNote">Review marks persist for this session.</span>
            </section>
            <section>
              <h2>Activity log</h2>
              {log.length ? (
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Container</th>
                        <th>Writes/s</th>
                        <th>Risk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {log.map(r => (
                        <tr key={rowKey(r)}>
                          <td>{time(r)}</td>
                          <td>{r.source}</td>
                          <td>{number(r.writes)}</td>
                          <td>{r.ready ? r.score : 'Learning'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="emptyMsg">Waiting for activity.</p>
              )}
            </section>
          </div>
        )}

        {page === 3 && (
          <div className="pair">
            <section>
              <h2>Backup versions</h2>
              <small>canary.txt · CLI restore to a new directory</small>
              <div style={{marginTop: 10}}>
                {backups.map((b, i) => (
                  <button className="version" key={i} aria-pressed={backup === b} onClick={() => V(String(b.version))}>
                    {String(b.version)}
                    <State label={b.verified ? 'Verified' : 'Failed'} />
                  </button>
                ))}
                {!backups.length && (
                  <p className="emptyMsg">{replay ? 'Exit replay to view backups.' : loading ? 'Checking…' : 'No backups found.'}</p>
                )}
              </div>
            </section>
            <section>
              <h2>Checksum</h2>
              {backup ? (
                <Facts
                  obj={{
                    Version: backup.version,
                    Verified: backup.verified,
                    'Matches current': backup.canary_matches,
                    'SHA-256': backup.sha256,
                  }}
                />
              ) : (
                <p className="emptyMsg">Select a backup to verify.</p>
              )}
            </section>
          </div>
        )}

        {page === 4 && (
          <>
            <section>
              <h2>How it works</h2>
              <div className="flow">
                {['Containers', 'Linux kernel', 'eBPF sensor', 'C++ collector', 'Dashboard'].map((t, i) => (
                  <div key={t}>
                    {i > 0 && <ChevronRight />}
                    {t}
                  </div>
                ))}
              </div>
            </section>
            {replay ? (
              <section>
                <p className="emptyMsg">Exit replay to view host health and results.</p>
              </section>
            ) : (
              <>
                <section>
                  <h2>System health</h2>
                  <Facts
                    obj={{
                      Stream: stream,
                      SQLite: d.database == null ? undefined : d.database ? 'Ready' : 'Unavailable',
                      Threshold: threshold,
                      ...d.health,
                    }}
                  />
                </section>
                <Results />
              </>
            )}
          </>
        )}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)

