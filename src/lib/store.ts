import type { Checkin, CheckStatus, Circle, Hazard, Member, Neighbor, Round, User } from './types'

/** Everything the UI needs. Two implementations: the Amplify Gen 3 backend, and an in-browser demo. */
export interface Store {
  mode: 'cloud' | 'demo'
  currentUser(): Promise<User | null>
  signUp(email: string, password: string, name: string): Promise<{ needsVerification: boolean }>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  listCircles(): Promise<Circle[]>
  createCircle(input: { name: string; area_label: string; lat: number; lon: number }, displayName: string): Promise<Circle>
  joinCircle(invite: string, displayName: string): Promise<Circle>
  listMembers(circleId: string): Promise<Member[]>
  listNeighbors(circleId: string): Promise<Neighbor[]>
  saveNeighbor(n: Omit<Neighbor, 'id'> & { id?: string }): Promise<Neighbor>
  deleteNeighbor(id: string): Promise<void>
  listRounds(circleId: string): Promise<Round[]>
  startRound(circleId: string, hazard: Hazard, alertEvent: string | null): Promise<Round>
  closeRound(roundId: string): Promise<void>
  listCheckins(roundId: string): Promise<Checkin[]>
  recordCheckin(roundId: string, neighborId: string, status: CheckStatus, note: string, byName: string): Promise<Checkin>
}

/** Invite = "<circle uuid>.<join code>", shared as a link: ?join=<invite> */
export function parseInvite(invite: string): { circleId: string; code: string } {
  const raw = invite.trim()
  const fromUrl = raw.includes('join=') ? new URLSearchParams(raw.slice(raw.indexOf('?'))).get('join') ?? '' : raw
  const [circleId, code] = fromUrl.split('.')
  if (!circleId || !code || !/^[0-9a-f-]{36}$/i.test(circleId)) throw new Error('That invite link or code doesn\'t look right.')
  return { circleId, code }
}

export class StoreError extends Error {}
