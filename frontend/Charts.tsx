import {number, clock} from './feed'
import type {Data, Row} from './model'

const colors = ['#6FE3DC', '#38BDF8', '#9BC4FF']

export function Spark({values}: {values: number[]}) {
  if (values.length < 2) return <small>Waiting for samples…</small>
  const max = Math.max(1, ...values)
  const pts = values.map((v, i) => [(240 * i) / (values.length - 1), 40 - (34 * v) / max].join(',')).join(' ')
  return (
    <svg viewBox="0 0 240 44" role="img" aria-label="Recent writes per second">
      <polyline points={pts} fill="none" stroke="#6FE3DC" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Gauge({risk, threshold}: {risk?: number; threshold: number}) {
  const angle = Math.PI * (1 - threshold / 100)
  return (
    <svg width="104" height="58" viewBox="0 0 104 58" aria-label={'Risk threshold ' + threshold}>
      <path d="M10 50 A42 42 0 0 1 94 50" fill="none" stroke="rgba(132,232,238,0.18)" strokeWidth="9" strokeLinecap="round" />
      {!!risk && (
        <path
          d="M10 50 A42 42 0 0 1 94 50"
          pathLength="100"
          strokeDasharray={risk + ' 100'}
          fill="none"
          stroke="currentColor"
          strokeWidth="9"
          strokeLinecap="round"
        />
      )}
      <path
        stroke="#f0fbfc"
        strokeWidth="2"
        d={
          'M' +
          (52 + 34 * Math.cos(angle)) +
          ' ' +
          (50 - 34 * Math.sin(angle)) +
          'L' +
          (52 + 49 * Math.cos(angle)) +
          ' ' +
          (50 - 49 * Math.sin(angle))
        }
      />
    </svg>
  )
}

export function Donut({data}: {data: Data}) {
  const c = data.containers ?? []
  const vals = c.map(v => v.completed?.reduce((a, b) => a + b, 0) ?? 0)
  const total = vals.reduce((a, b) => a + b, 0)
  let end = 0
  const stops = vals.map((n, i) => colors[i % colors.length] + ' ' + end + '% ' + (end += (100 * n) / total) + '%')
  return (
    <section>
      <h2>System calls by container</h2>
      {!total ? (
        <p className="emptyMsg">{data.mode === 'REPLAY' ? 'No system calls in replay.' : 'Waiting for counters.'}</p>
      ) : (
        <div className="donutrow">
          <div className="donut" style={{background: 'conic-gradient(' + stops.join(',') + ')'}}>
            <b>
              <span>Total</span>
              {Intl.NumberFormat('en', {notation: 'compact'}).format(total)}
            </b>
          </div>
          <div className="legendList">
            {c.map((v, i) => (
              <div key={v.name} className="legend">
                <i style={{background: colors[i % colors.length]}} />
                {v.name}
                <b title={number(vals[i])}>{Math.round((vals[i] * 100) / total)}%</b>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

export function Bars({history}: {history: Row[][]}) {
  const rates = history.map(rows => rows.reduce((v, r) => v + r.writes, 0))
  const max = Math.max(...rates, 1)
  const label = (i: number) => {
    const r = history[i]?.[0]
    return r?.second ? '+' + r.second + 's' : clock(r?.timestamp)
  }
  return (
    <section>
      <div className="split">
        <h2>Writes per second</h2>
        <small>{history[0]?.[0]?.second ? 'Replay' : history.length + ' / 60'}</small>
      </div>
      {!rates.length ? (
        <p className="emptyMsg">Waiting for writes.</p>
      ) : (
        <>
          <div className="bars">
            {rates.map((v, i) => (
              <span
                key={i}
                style={{height: Math.max(2, (v / max) * 100) + '%'}}
                title={label(i) + ' · ' + number(v) + ' writes/s'}
                aria-label={number(v) + ' writes per second'}
              />
            ))}
          </div>
          <div className="split">
            <small>{label(0)}</small>
            <small>Peak {number(Math.max(...rates))}</small>
            <small>{label(rates.length - 1)}</small>
          </div>
        </>
      )}
    </section>
  )
}
