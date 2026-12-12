import { useState } from 'react'
import type { Need, Neighbor } from '../lib/types'
import { NEED_LABELS } from '../lib/types'

type Draft = Omit<Neighbor, 'id'> & { id?: string }

export default function NeighborForm({ circleId, initial, canDelete, onSave, onCancel, onDelete }: {
  circleId: string; initial: Neighbor | null; canDelete: boolean
  onSave: (n: Draft) => Promise<void>; onCancel: () => void; onDelete: (id: string) => Promise<void>
}) {
  const [d, setD] = useState<Draft>(initial ?? { circle_id: circleId, name: '', address: '', phone: '', needs: [], notes: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toggle = (n: Need) => setD({ ...d, needs: d.needs.includes(n) ? d.needs.filter((x) => x !== n) : [...d.needs, n] })

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <form className="neighbor-form" onSubmit={(e) => { e.preventDefault(); run(() => onSave(d)) }}>
      <div className="row">
        <label>Name<input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} required maxLength={80} /></label>
        <label>Phone<input value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} type="tel" /></label>
      </div>
      <label>Address or how to find them<input value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} /></label>
      <fieldset>
        <legend>What would make a storm harder for them?</legend>
        <div className="chips">
          {(Object.keys(NEED_LABELS) as Need[]).map((n) => (
            <button type="button" key={n} className={'chip chip-toggle' + (d.needs.includes(n) ? ' on' : '')} aria-pressed={d.needs.includes(n)} onClick={() => toggle(n)}>{NEED_LABELS[n]}</button>
          ))}
        </div>
      </fieldset>
      <label>Notes for volunteers<textarea value={d.notes} maxLength={500} onChange={(e) => setD({ ...d, notes: e.target.value })} placeholder="Back door only. Daughter Sue: (555) 0100." /></label>
      {error && <p className="error">{error}</p>}
      <div className="row-actions">
        <button className="btn btn-primary" disabled={busy}>Save</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        {initial && canDelete && <button type="button" className="btn btn-danger" disabled={busy} onClick={() => confirm('Remove ' + initial.name + '?') && run(() => onDelete(initial.id))}>Remove</button>}
      </div>
      <p className="muted small">Only volunteers in this circle can see this. Ask the neighbor's permission before adding them.</p>
    </form>
  )
}
