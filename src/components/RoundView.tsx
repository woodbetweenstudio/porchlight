import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Store } from '../lib/store'
import type { Checkin, CheckStatus, Circle, Neighbor, Round, User } from '../lib/types'
import { HAZARD_LABELS } from '../lib/types'
import { latestByNeighbor, rankNeighbors, roundStats } from '../lib/priority'

const STATUS_LABEL: Record<CheckStatus, string> = { safe: 'Safe', needs_help: 'Needs help', no_answer: 'No answer' }

export default function RoundView({ store, user, circle, round, neighbors, onBack }: {
  store: Store; user: User; circle: Circle; round: Round; neighbors: Neighbor[]; onBack: () => void
}) {
  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [closed, setClosed] = useState(Boolean(round.closed_at))
  const [error, setError] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [now, setNow] = useState(Date.now())

  const load = useCallback(() => store.listCheckins(round.id).then(setCheckins).catch((e) => setError(e.message)), [store, round.id])
  useEffect(() => {
    load()
    if (closed) return
    const t = setInterval(() => { load(); setNow(Date.now()) }, 10000) // other volunteers' check-ins appear within 10s
    return () => clearInterval(t)
  }, [load, closed])

  const ranked = useMemo(() => rankNeighbors(neighbors, round.hazard), [neighbors, round.hazard])
  const latest = useMemo(() => latestByNeighbor(checkins), [checkins])
  const stats = roundStats(neighbors, checkins, round.started_at)
  const elapsed = Math.max(0, Math.round(((closed && round.closed_at ? Date.parse(round.closed_at) : now) - Date.parse(round.started_at)) / 60000))

  async function mark(n: Neighbor, status: CheckStatus) {
    setError('')
    try {
      const c = await store.recordCheckin(round.id, n.id, status, notes[n.id] ?? '', user.name)
      setCheckins((cs) => [...cs, c]); setNotes((x) => ({ ...x, [n.id]: '' }))
    } catch (e) { setError((e as Error).message) }
  }

  async function close() {
    if (stats.pending > 0 && !confirm(stats.pending + ' neighbors have no check-in yet. Close the round anyway?')) return
    try { await store.closeRound(round.id); setClosed(true) } catch (e) { setError((e as Error).message) }
  }

  return (
    <div className="stack round">
      <div className="page-head">
        <div>
          <button className="link no-print" onClick={onBack}>← {circle.name}</button>
          <h1>{round.alert_event ?? HAZARD_LABELS[round.hazard]} check-in</h1>
          <p className="muted">Started {new Date(round.started_at).toLocaleString()} · sorted by who's most at risk in {HAZARD_LABELS[round.hazard].toLowerCase()}</p>
        </div>
        <div className="row-actions no-print">
          <button className="btn btn-ghost" onClick={() => window.print()}>Print roster</button>
          {!closed && <button className="btn" onClick={close}>Close round</button>}
        </div>
      </div>

      <section className="stats" aria-live="polite">
        <div className="stat"><span className="big">{stats.reachedPct}%</span><span>reached</span></div>
        <div className="stat stat-safe"><span className="big">{stats.safe}</span><span>safe</span></div>
        <div className="stat stat-help"><span className="big">{stats.needsHelp}</span><span>need help</span></div>
        <div className="stat"><span className="big">{stats.pending + stats.noAnswer}</span><span>still to reach</span></div>
        <div className="stat"><span className="big">{stats.minutesToAllReached ?? elapsed}</span><span>{stats.minutesToAllReached !== null ? 'min to reach everyone' : 'min elapsed'}</span></div>
      </section>
      <div className="progress" role="progressbar" aria-valuenow={stats.reachedPct} aria-valuemin={0} aria-valuemax={100}><div style={{ width: stats.reachedPct + '%' }} /></div>
      {error && <p className="error" role="alert">{error}</p>}
      {closed && <p className="ok">Round closed. {stats.safe} safe, {stats.needsHelp} needed help, {stats.pending + stats.noAnswer} not reached.</p>}

      <ol className="roster">
        {ranked.map(({ neighbor: n, score, reasons }, i) => {
          const c = latest.get(n.id)
          return (
            <li key={n.id} className={'roster-item ' + (c ? 'is-' + c.status : 'is-pending')}>
              <div className="rank">{i + 1}</div>
              <div className="who">
                <div className="name">{n.name} {score >= 7 && !c && <span className="badge badge-hot">High priority</span>}</div>
                <div className="muted small">{n.address}{n.phone && <> · <a href={'tel:' + n.phone}>{n.phone}</a></>}</div>
                {reasons.length > 0 && <div className="small why">Why first: {reasons.join(', ')}</div>}
                {n.notes && <div className="small notes">{n.notes}</div>}
                {c && <div className="small status-line">{STATUS_LABEL[c.status]} · {c.checked_by_name || 'volunteer'} · {new Date(c.checked_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{c.note && ' · "' + c.note + '"'}</div>}
              </div>
              {!closed && (
                <div className="actions no-print">
                  <input className="note" placeholder="Note (optional)" value={notes[n.id] ?? ''} onChange={(e) => setNotes({ ...notes, [n.id]: e.target.value })} maxLength={300} aria-label={'Note for ' + n.name} />
                  <div className="btns">
                    <button className="btn btn-safe" onClick={() => mark(n, 'safe')}>Safe</button>
                    <button className="btn btn-help" onClick={() => mark(n, 'needs_help')}>Needs help</button>
                    <button className="btn btn-ghost" onClick={() => mark(n, 'no_answer')}>No answer</button>
                  </div>
                </div>
              )}
              <div className="print-only checkboxes">☐ Safe ☐ Needs help ☐ No answer</div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
