import type { Checkin, Hazard, Need, Neighbor } from './types'
import { NEED_LABELS } from './types'

// How much each need raises a neighbor's urgency for each hazard (0-5).
// Grounded in common emergency-management guidance: mobile homes are the most
// dangerous place in a tornado; people who rely on powered medical equipment are
// most at risk in heat, ice and outages; people who live alone have no one to notice.
export const WEIGHTS: Record<Hazard, Partial<Record<Need, number>>> = {
  tornado: { mobile_home: 5, mobility: 4, hearing_vision: 4, lives_alone: 2, no_phone: 3, caregiver_needed: 3, power_dependent: 2, no_vehicle: 1 },
  heat: { power_dependent: 5, lives_alone: 4, mobility: 3, caregiver_needed: 4, no_vehicle: 2, mobile_home: 2, no_phone: 2, hearing_vision: 1 },
  winter: { power_dependent: 5, mobile_home: 3, lives_alone: 3, mobility: 3, no_vehicle: 3, caregiver_needed: 3, no_phone: 2, hearing_vision: 1 },
  flood: { mobility: 5, no_vehicle: 4, mobile_home: 3, hearing_vision: 3, caregiver_needed: 3, lives_alone: 2, no_phone: 3, power_dependent: 2 },
  power: { power_dependent: 5, caregiver_needed: 3, lives_alone: 3, mobility: 2, no_phone: 3, mobile_home: 1, no_vehicle: 1, hearing_vision: 1 },
  storm: { mobile_home: 4, power_dependent: 3, mobility: 3, lives_alone: 2, hearing_vision: 3, no_phone: 2, caregiver_needed: 2, no_vehicle: 1 },
  general: { power_dependent: 3, mobility: 3, lives_alone: 3, caregiver_needed: 3, mobile_home: 2, no_phone: 2, hearing_vision: 2, no_vehicle: 1 },
}

export interface Ranked { neighbor: Neighbor; score: number; reasons: string[] }

export function rankNeighbors(neighbors: Neighbor[], hazard: Hazard): Ranked[] {
  const w = WEIGHTS[hazard]
  return neighbors
    .map((neighbor) => {
      const hits = neighbor.needs
        .map((n) => ({ n, v: w[n] ?? 0 }))
        .filter((h) => h.v > 0)
        .sort((a, b) => b.v - a.v)
      return { neighbor, score: hits.reduce((s, h) => s + h.v, 0), reasons: hits.slice(0, 2).map((h) => NEED_LABELS[h.n]) }
    })
    .sort((a, b) => b.score - a.score || a.neighbor.name.localeCompare(b.neighbor.name))
}

/** Map an NWS alert "event" name to the hazard Porchlight plans for. */
export function hazardFromEvent(event: string): Hazard {
  const e = event.toLowerCase()
  if (e.includes('tornado')) return 'tornado'
  if (e.includes('heat')) return 'heat'
  if (/(winter|ice|freez|snow|blizzard|cold|chill|sleet)/.test(e)) return 'winter'
  if (e.includes('flood')) return 'flood'
  if (/(thunderstorm|wind|hurricane|tropical)/.test(e)) return 'storm'
  return 'general'
}

/** The most recent check-in per neighbor wins (a "no answer" can later become "safe"). */
export function latestByNeighbor(checkins: Checkin[]): Map<string, Checkin> {
  const m = new Map<string, Checkin>()
  for (const c of [...checkins].sort((a, b) => a.checked_at.localeCompare(b.checked_at))) m.set(c.neighbor_id, c)
  return m
}

export interface RoundStats { total: number; safe: number; needsHelp: number; noAnswer: number; pending: number; reachedPct: number; minutesToAllReached: number | null }

export function roundStats(neighbors: Neighbor[], checkins: Checkin[], startedAt: string): RoundStats {
  const latest = latestByNeighbor(checkins.filter((c) => neighbors.some((n) => n.id === c.neighbor_id)))
  let safe = 0, needsHelp = 0, noAnswer = 0
  let lastReach = 0
  for (const c of latest.values()) {
    if (c.status === 'safe') safe++
    else if (c.status === 'needs_help') needsHelp++
    else noAnswer++
    if (c.status !== 'no_answer') lastReach = Math.max(lastReach, Date.parse(c.checked_at))
  }
  const total = neighbors.length
  const reached = safe + needsHelp
  return {
    total, safe, needsHelp, noAnswer,
    pending: total - latest.size,
    reachedPct: total ? Math.round((reached / total) * 100) : 0,
    minutesToAllReached: total && reached === total ? Math.max(0, Math.round((lastReach - Date.parse(startedAt)) / 60000)) : null,
  }
}
