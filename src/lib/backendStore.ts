import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { Store } from './store'
import { parseInvite, StoreError } from './store'
import type { Checkin, Circle, Member, Neighbor, Round } from './types'

type Result<T> = { data: T | null; error: { message?: string; code?: string; status?: number } | null }

function must<T>(r: Result<T>, what: string): T {
  if (r.error) {
    const offline = r.error.status === 0
    throw new StoreError(offline ? 'Can\'t reach the Porchlight server. Check your connection and try again.' : what + ': ' + (r.error.message ?? r.error.code ?? 'unknown error'))
  }
  return r.data as T
}

export function backendConfigured(): boolean {
  return Boolean(import.meta.env.AMPLIFY_BACKEND_URL && import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY)
}

export function createBackendStore(): Store {
  const db = createClient<any>(import.meta.env.AMPLIFY_BACKEND_URL as string, import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY as string)
  const auth: any = (db as any).auth

  return {
    mode: 'cloud',
    async currentUser() {
      const { data } = await auth.getSession()
      const u = data?.session?.user
      return u ? { id: u.id, email: u.email ?? '', name: u.name ?? u.email ?? 'Volunteer' } : null
    },
    async signUp(email, password, name) {
      const r = await auth.signUp.email({ email, password, name, callbackURL: window.location.origin })
      must(r, 'Sign-up failed')
      return { needsVerification: !r.data?.session }
    },
    async signIn(email, password) { must(await auth.signIn.email({ email, password }), 'Sign-in failed') },
    async signOut() { await auth.signOut() },
    async listCircles() {
      return must<Circle[]>(await db.from('circles').select('id, name, area_label, lat, lon, join_code').order('created_at'), 'Loading circles')
    },
    async createCircle(input, displayName) {
      const c = must<Circle>(await db.from('circles').insert(input).select('id, name, area_label, lat, lon, join_code').single(), 'Creating circle')
      must(await db.from('circle_members').insert({ circle_id: c.id, role: 'coordinator', display_name: displayName }), 'Adding you as coordinator')
      return c
    },
    async joinCircle(invite, displayName) {
      const { circleId, code } = parseInvite(invite)
      const r = await db.from('circle_members').insert({ circle_id: circleId, role: 'volunteer', display_name: displayName, join_code: code })
      if (r.error && !String(r.error.code).includes('23505')) throw new StoreError('That invite didn\'t work. Ask your coordinator for a fresh link.')
      return must<Circle>(await db.from('circles').select('id, name, area_label, lat, lon').eq('id', circleId).single(), 'Opening circle')
    },
    async listMembers(circleId) {
      return must<Member[]>(await db.from('circle_members').select('circle_id, user_id, role, display_name').eq('circle_id', circleId), 'Loading members')
    },
    async listNeighbors(circleId) {
      return must<Neighbor[]>(await db.from('neighbors').select('id, circle_id, name, address, phone, needs, notes').eq('circle_id', circleId).order('name'), 'Loading neighbors')
    },
    async saveNeighbor(n) {
      const { id, circle_id, ...fields } = n
      const q = id ? db.from('neighbors').update(fields).eq('id', id) : db.from('neighbors').insert({ circle_id, ...fields })
      return must<Neighbor>(await q.select('id, circle_id, name, address, phone, needs, notes').single(), 'Saving neighbor')
    },
    async deleteNeighbor(id) {
      const rows = must<unknown[]>(await db.from('neighbors').delete().eq('id', id).select('id'), 'Removing neighbor')
      if (!rows.length) throw new StoreError('Only a coordinator can remove a neighbor.')
    },
    async listRounds(circleId) {
      return must<Round[]>(await db.from('rounds').select('id, circle_id, hazard, alert_event, started_at, closed_at').eq('circle_id', circleId).order('started_at', { ascending: false }), 'Loading rounds')
    },
    async startRound(circleId, hazard, alertEvent) {
      return must<Round>(await db.from('rounds').insert({ circle_id: circleId, hazard, alert_event: alertEvent }).select('id, circle_id, hazard, alert_event, started_at, closed_at').single(), 'Starting round')
    },
    async closeRound(roundId) { must(await db.from('rounds').update({ closed_at: new Date().toISOString() }).eq('id', roundId), 'Closing round') },
    async listCheckins(roundId) {
      return must<Checkin[]>(await db.from('checkins').select('id, round_id, neighbor_id, status, note, checked_by_name, checked_at').eq('round_id', roundId), 'Loading check-ins')
    },
    async recordCheckin(roundId, neighborId, status, note, byName) {
      return must<Checkin>(await db.from('checkins').insert({ round_id: roundId, neighbor_id: neighborId, status, note, checked_by_name: byName }).select('id, round_id, neighbor_id, status, note, checked_by_name, checked_at').single(), 'Saving check-in')
    },
  }
}
