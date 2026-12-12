import { useCallback, useEffect, useState } from 'react'
import type { Store } from '../lib/store'
import type { Circle, Hazard, Member, Neighbor, Round, User } from '../lib/types'
import { HAZARD_LABELS, NEED_LABELS } from '../lib/types'
import { fetchAlerts, type WeatherAlert } from '../lib/nws'
import NeighborForm from './NeighborForm'
import RoundView from './RoundView'

export default function CircleHome({ store, user, circle }: { store: Store; user: User; circle: Circle }) {
  const [neighbors, setNeighbors] = useState<Neighbor[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [rounds, setRounds] = useState<Round[]>([])
  const [alerts, setAlerts] = useState<WeatherAlert[] | null>(null)
  const [alertError, setAlertError] = useState('')
  const [editing, setEditing] = useState<Neighbor | 'new' | null>(null)
  const [openRound, setOpenRound] = useState<Round | null>(null)
  const [hazard, setHazard] = useState<Hazard>('general')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const isCoordinator = members.some((m) => m.user_id === user.id && m.role === 'coordinator')

  const reload = useCallback(async () => {
    try {
      const [n, m, r] = await Promise.all([store.listNeighbors(circle.id), store.listMembers(circle.id), store.listRounds(circle.id)])
      setNeighbors(n); setMembers(m); setRounds(r)
    } catch (e) { setError((e as Error).message) }
  }, [store, circle.id])

  useEffect(() => { reload() }, [reload])

  useEffect(() => {
    const ctl = new AbortController()
    const load = () => fetchAlerts(circle.lat, circle.lon, ctl.signal)
      .then((a) => { setAlerts(a); setAlertError(''); if (a[0]) setHazard(a[0].hazard) })
      .catch((e) => { if (!ctl.signal.aborted) setAlertError('Couldn\'t load weather alerts right now (' + (e as Error).message + '). You can still start a round by hand.') })
    load()
    const t = setInterval(load, 5 * 60 * 1000)
    return () => { ctl.abort(); clearInterval(t) }
  }, [circle.lat, circle.lon])

  async function start(h: Hazard, event: string | null) {
    setError('')
    try { const r = await store.startRound(circle.id, h, event); setRounds((rs) => [r, ...rs]); setOpenRound(r) } catch (e) { setError((e as Error).message) }
  }

  if (openRound) {
    return <RoundView store={store} user={user} circle={circle} round={openRound} neighbors={neighbors}
      onBack={() => { setOpenRound(null); reload() }} />
  }

  const active = rounds.find((r) => !r.closed_at)
  const inviteLink = circle.join_code ? window.location.origin + '/?join=' + circle.id + '.' + circle.join_code : ''

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{circle.name}</h1>
          <p className="muted">{circle.area_label} · {neighbors.length} neighbors · {members.length} {members.length === 1 ? 'volunteer' : 'volunteers'}</p>
        </div>
        {inviteLink && isCoordinator && (
          <button className="btn btn-ghost" onClick={async () => { await navigator.clipboard?.writeText(inviteLink); setCopied(true); setTimeout(() => setCopied(false), 2000) }}>
            {copied ? 'Invite link copied ✓' : 'Copy volunteer invite link'}
          </button>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <section className={'card alerts ' + (alerts && alerts.length ? 'alerts-live' : '')} aria-live="polite">
        <h2>Weather alerts for this area</h2>
        {alerts === null && !alertError && <p className="muted">Checking the National Weather Service…</p>}
        {alertError && <p className="warn">{alertError}</p>}
        {alerts && alerts.length === 0 && <p className="muted">No active alerts right now. Good time to update your neighbor list.</p>}
        {alerts && alerts.slice(0, 3).map((a) => (
          <div key={a.id} className={'alert alert-' + a.severity.toLowerCase()}>
            <div>
              <strong>{a.event}</strong> <span className="badge">{a.severity}</span>
              <p className="small">{a.headline}</p>
            </div>
            {!active && <button className="btn btn-primary" onClick={() => start(a.hazard, a.event)}>Start check-in round</button>}
          </div>
        ))}
        {active ? (
          <div className="active-round">
            <span>A <strong>{HAZARD_LABELS[active.hazard]}</strong> round is in progress.</span>
            <button className="btn btn-primary" onClick={() => setOpenRound(active)}>Open roster →</button>
          </div>
        ) : (
          <div className="manual">
            <label>Start a round by hand
              <select value={hazard} onChange={(e) => setHazard(e.target.value as Hazard)}>
                {Object.entries(HAZARD_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <button className="btn" onClick={() => start(hazard, null)} disabled={!neighbors.length}>Start round</button>
          </div>
        )}
      </section>

      <section className="card">
        <div className="section-head">
          <h2>Neighbors we check on</h2>
          <button className="btn" onClick={() => setEditing('new')}>+ Add neighbor</button>
        </div>
        {editing && (
          <NeighborForm circleId={circle.id} initial={editing === 'new' ? null : editing} canDelete={isCoordinator}
            onCancel={() => setEditing(null)}
            onSave={async (n) => { await store.saveNeighbor(n); setEditing(null); reload() }}
            onDelete={async (id) => { await store.deleteNeighbor(id); setEditing(null); reload() }} />
        )}
        {neighbors.length === 0 ? <p className="muted">No one yet. Add the people on your street who'd need a knock on the door.</p> : (
          <ul className="neighbor-list">
            {neighbors.map((n) => (
              <li key={n.id}>
                <button className="neighbor" onClick={() => setEditing(n)}>
                  <span className="name">{n.name}</span>
                  <span className="muted small">{n.address}</span>
                  <span className="chips">{n.needs.map((x) => <span key={x} className="chip">{NEED_LABELS[x]}</span>)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {rounds.some((r) => r.closed_at) && (
        <section className="card">
          <h2>Past rounds</h2>
          <ul className="history">
            {rounds.filter((r) => r.closed_at).map((r) => (
              <li key={r.id}><button className="link" onClick={() => setOpenRound(r)}>
                {new Date(r.started_at).toLocaleString()} · {r.alert_event ?? HAZARD_LABELS[r.hazard]}
              </button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
