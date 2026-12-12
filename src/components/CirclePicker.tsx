import { useEffect, useState } from 'react'
import type { Store } from '../lib/store'
import type { Circle, User } from '../lib/types'

export default function CirclePicker({ store, user, onOpen }: { store: Store; user: User; onOpen: (c: Circle) => void }) {
  const [circles, setCircles] = useState<Circle[] | null>(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [area, setArea] = useState('')
  const [lat, setLat] = useState('')
  const [lon, setLon] = useState('')
  const [invite, setInvite] = useState(new URLSearchParams(window.location.search).get('join') ?? '')

  useEffect(() => { store.listCircles().then(setCircles).catch((e) => setError(e.message)) }, [store])

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (p) => { setLat(p.coords.latitude.toFixed(4)); setLon(p.coords.longitude.toFixed(4)) },
      () => setError('Couldn\'t read your location; type the latitude and longitude instead.'),
    )
  }

  async function create(e: React.FormEvent) {
    e.preventDefault(); setError('')
    const la = Number(lat), lo = Number(lon)
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) { setError('Enter a valid latitude and longitude.'); return }
    try { onOpen(await store.createCircle({ name, area_label: area, lat: la, lon: lo }, user.name)) } catch (err) { setError((err as Error).message) }
  }
  async function join(e: React.FormEvent) {
    e.preventDefault(); setError('')
    try { onOpen(await store.joinCircle(invite, user.name)) } catch (err) { setError((err as Error).message) }
  }

  return (
    <div className="stack">
      <h1>Your circles</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {circles === null ? <p className="muted">Loading…</p> : circles.length === 0 ? (
        <p className="muted">You're not in a circle yet. Start one for your church or street, or join with an invite link.</p>
      ) : (
        <ul className="circle-list">
          {circles.map((c) => (
            <li key={c.id}><button className="card circle-card" onClick={() => onOpen(c)}><strong>{c.name}</strong><span className="muted">{c.area_label}</span></button></li>
          ))}
        </ul>
      )}
      <div className="grid2">
        <form className="card" onSubmit={create}>
          <h2>Start a circle</h2>
          <label>Circle name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="First Street Church care team" required maxLength={80} /></label>
          <label>Town or area<input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Portland, TN" /></label>
          <div className="row">
            <label>Latitude<input value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" required /></label>
            <label>Longitude<input value={lon} onChange={(e) => setLon(e.target.value)} inputMode="decimal" required /></label>
          </div>
          <button type="button" className="link" onClick={useMyLocation}>Use my location</button>
          <button className="btn btn-primary">Create circle</button>
        </form>
        <form className="card" onSubmit={join}>
          <h2>Join a circle</h2>
          <label>Invite link or code<input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Paste the link your coordinator sent" required /></label>
          <button className="btn">Join</button>
        </form>
      </div>
    </div>
  )
}
