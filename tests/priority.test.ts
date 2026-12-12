import { describe, it, expect } from 'vitest'
import { hazardFromEvent, rankNeighbors, roundStats } from '../src/lib/priority'
import { parseAlerts } from '../src/lib/nws'
import { parseInvite } from '../src/lib/store'
import type { Neighbor, Checkin } from '../src/lib/types'

const nb = (id: string, name: string, needs: Neighbor['needs']): Neighbor => ({ id, circle_id: 'c', name, address: '', phone: '', needs, notes: '' })
const people = [nb('1', 'Bev', ['lives_alone']), nb('2', 'June', ['power_dependent', 'lives_alone']), nb('3', 'Rosa', ['mobile_home', 'caregiver_needed']), nb('4', 'Al', [])]

describe('rankNeighbors', () => {
  it('puts mobile homes first for tornadoes', () => { expect(rankNeighbors(people, 'tornado')[0].neighbor.name).toBe('Rosa') })
  it('puts power-dependent first for heat and explains why', () => {
    const r = rankNeighbors(people, 'heat')
    expect(r[0].neighbor.name).toBe('June')
    expect(r[0].reasons[0]).toMatch(/power-dependent/)
    expect(r.at(-1)!.neighbor.name).toBe('Al')
  })
})

describe('hazardFromEvent', () => {
  it.each([['Tornado Warning', 'tornado'], ['Extreme Heat Warning', 'heat'], ['Ice Storm Warning', 'winter'], ['Flash Flood Warning', 'flood'], ['Severe Thunderstorm Watch', 'storm'], ['Special Weather Statement', 'general']])('%s -> %s', (e, h) => {
    expect(hazardFromEvent(e)).toBe(h)
  })
})

describe('roundStats', () => {
  const start = '2027-01-10T12:00:00Z'
  const ck = (n: string, status: Checkin['status'], min: number): Checkin => ({ id: n + min, round_id: 'r', neighbor_id: n, status, note: '', checked_by_name: '', checked_at: new Date(Date.parse(start) + min * 60000).toISOString() })
  it('counts the latest status per neighbor and time to reach everyone', () => {
    const s = roundStats(people, [ck('1', 'no_answer', 5), ck('1', 'safe', 20), ck('2', 'needs_help', 8), ck('3', 'safe', 12), ck('4', 'safe', 31)], start)
    expect(s).toMatchObject({ total: 4, safe: 3, needsHelp: 1, noAnswer: 0, pending: 0, reachedPct: 100, minutesToAllReached: 31 })
  })
  it('reports pending and no time while someone is unreached', () => {
    const s = roundStats(people, [ck('1', 'no_answer', 5)], start)
    expect(s).toMatchObject({ pending: 3, noAnswer: 1, reachedPct: 0, minutesToAllReached: null })
  })
})

describe('parseAlerts / parseInvite', () => {
  it('orders by severity and maps hazards', () => {
    const a = parseAlerts({ features: [
      { id: 'a', properties: { event: 'Wind Advisory', severity: 'Minor', headline: 'h', ends: null, expires: null } },
      { id: 'b', properties: { event: 'Tornado Warning', severity: 'Extreme', headline: 'h', ends: null, expires: null } },
    ] })
    expect(a.map((x) => x.hazard)).toEqual(['tornado', 'storm'])
  })
  it('accepts a link or a bare code, rejects junk', () => {
    const id = '6f1c2a8e-0d3b-4c55-9a77-3b9d1e2f4a10'
    expect(parseInvite('https://x.amplify.app/?join=' + id + '.ABCD1234')).toEqual({ circleId: id, code: 'ABCD1234' })
    expect(parseInvite(id + '.ab')).toEqual({ circleId: id, code: 'ab' })
    expect(() => parseInvite('hello')).toThrow()
  })
})
