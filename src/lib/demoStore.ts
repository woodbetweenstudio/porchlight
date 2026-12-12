import type { Store } from './store'
import { parseInvite, StoreError } from './store'
import type { Checkin, Circle, Member, Neighbor, Round } from './types'

// A complete in-browser stand-in for the backend so anyone can try Porchlight
// without an account. Data lives in localStorage on this device only.
// All demo people are fictional.

interface DemoData { circles: Circle[]; members: Member[]; neighbors: Neighbor[]; rounds: Round[]; checkins: Checkin[] }
const KEY = 'porchlight-demo-v1'
const uid = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(16).slice(2) + '-0000-4000-8000-' + Date.now().toString(16).padStart(12, '0'))

export function seed(): DemoData {
  const circle: Circle = { id: '6f1c2a8e-0d3b-4c55-9a77-3b9d1e2f4a10', name: 'Maple Street Neighbors', area_label: 'Portland, TN (demo)', lat: 36.5817, lon: -86.5164, join_code: 'DEMO2027' }
  const n = (name: string, address: string, needs: Neighbor['needs'], notes = ''): Neighbor => ({ id: uid(), circle_id: circle.id, name, address, phone: '(555) 01' + Math.floor(10 + Math.random() * 89), needs, notes })
  return {
    circles: [circle],
    members: [{ circle_id: circle.id, user_id: 'demo-user', role: 'coordinator', display_name: 'You (demo)' }],
    neighbors: [
      n('June P.', '114 Maple St', ['power_dependent', 'lives_alone'], 'Home oxygen concentrator. Daughter in Nashville.'),
      n('Earl & Dot W.', '120 Maple St', ['mobility', 'no_vehicle'], 'Dot uses a walker. Knock loudly.'),
      n('Rosa M.', 'Lot 7, Shady Acres', ['mobile_home', 'caregiver_needed'], 'Two grandkids most weekends.'),
      n('Mr. Hollis T.', '9 Church St', ['hearing_vision', 'lives_alone', 'no_phone'], 'Hard of hearing. Text his neighbor Ray.'),
      n('Ana & baby Luis', 'Lot 12, Shady Acres', ['mobile_home', 'no_vehicle']),
      n('Bev K.', '203 Oak Ave', ['lives_alone']),
      n('The Nguyen family', '31 Elm Ct', ['power_dependent'], 'Son uses a home ventilator at night.'),
    ],
    rounds: [], checkins: [],
  }
}

export function createDemoStore(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): Store {
  const load = (): DemoData => { try { const s = storage.getItem(KEY); if (s) return JSON.parse(s) } catch { /* fall through */ } const d = seed(); storage.setItem(KEY, JSON.stringify(d)); return d }
  const save = (d: DemoData) => storage.setItem(KEY, JSON.stringify(d))
  const tick = () => new Promise((r) => setTimeout(r, 60))
  return {
    mode: 'demo',
    async currentUser() { return { id: 'demo-user', email: 'demo@porchlight.local', name: 'You (demo)' } },
    async signUp() { return { needsVerification: false } },
    async signIn() {}, async signOut() {},
    async listCircles() { await tick(); return load().circles },
    async createCircle(input) { const d = load(); const c = { ...input, id: uid(), join_code: Math.random().toString(36).slice(2, 10).toUpperCase() }; d.circles.push(c); d.members.push({ circle_id: c.id, user_id: 'demo-user', role: 'coordinator', display_name: 'You (demo)' }); save(d); return c },
    async joinCircle(invite) { const { circleId } = parseInvite(invite); const c = load().circles.find((x) => x.id === circleId); if (!c) throw new StoreError('That invite didn\'t work in the demo.'); return c },
    async listMembers(id) { return load().members.filter((m) => m.circle_id === id) },
    async listNeighbors(id) { await tick(); return load().neighbors.filter((n) => n.circle_id === id).sort((a, b) => a.name.localeCompare(b.name)) },
    async saveNeighbor(n) { const d = load(); const row = { ...n, id: n.id ?? uid() } as Neighbor; d.neighbors = d.neighbors.filter((x) => x.id !== row.id).concat(row); save(d); return row },
    async deleteNeighbor(id) { const d = load(); d.neighbors = d.neighbors.filter((x) => x.id !== id); save(d) },
    async listRounds(id) { return load().rounds.filter((r) => r.circle_id === id).sort((a, b) => b.started_at.localeCompare(a.started_at)) },
    async startRound(circle_id, hazard, alert_event) { const d = load(); const r: Round = { id: uid(), circle_id, hazard, alert_event, started_at: new Date().toISOString(), closed_at: null }; d.rounds.push(r); save(d); return r },
    async closeRound(id) { const d = load(); const r = d.rounds.find((x) => x.id === id); if (r) r.closed_at = new Date().toISOString(); save(d) },
    async listCheckins(id) { return load().checkins.filter((c) => c.round_id === id) },
    async recordCheckin(round_id, neighbor_id, status, note, checked_by_name) {
      const d = load(); const r = d.rounds.find((x) => x.id === round_id)
      if (!r || r.closed_at) throw new StoreError('This round is closed.')
      const c: Checkin = { id: uid(), round_id, neighbor_id, status, note, checked_by_name, checked_at: new Date().toISOString() }
      d.checkins.push(c); save(d); return c
    },
  }
}

export function resetDemo(storage: Pick<Storage, 'removeItem'> = localStorage) { storage.removeItem(KEY) }
