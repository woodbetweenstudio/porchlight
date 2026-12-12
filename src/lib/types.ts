export type Need =
  | 'power_dependent' | 'mobility' | 'lives_alone' | 'mobile_home'
  | 'no_vehicle' | 'hearing_vision' | 'no_phone' | 'caregiver_needed'

export type Hazard = 'tornado' | 'heat' | 'winter' | 'flood' | 'power' | 'storm' | 'general'
export type CheckStatus = 'safe' | 'needs_help' | 'no_answer'

export interface Circle { id: string; name: string; area_label: string; lat: number; lon: number; join_code?: string }
export interface Member { circle_id: string; user_id: string; role: 'coordinator' | 'volunteer'; display_name: string }
export interface Neighbor { id: string; circle_id: string; name: string; address: string; phone: string; needs: Need[]; notes: string }
export interface Round { id: string; circle_id: string; hazard: Hazard; alert_event: string | null; started_at: string; closed_at: string | null }
export interface Checkin { id: string | number; round_id: string; neighbor_id: string; status: CheckStatus; note: string; checked_by_name: string; checked_at: string }
export interface User { id: string; email: string; name: string }

export const NEED_LABELS: Record<Need, string> = {
  power_dependent: 'Oxygen / power-dependent',
  mobility: 'Limited mobility',
  lives_alone: 'Lives alone',
  mobile_home: 'Mobile home',
  no_vehicle: 'No vehicle',
  hearing_vision: 'Hearing / vision loss',
  no_phone: 'No reliable phone',
  caregiver_needed: 'Needs a caregiver',
}

export const HAZARD_LABELS: Record<Hazard, string> = {
  tornado: 'Tornado', heat: 'Extreme heat', winter: 'Winter storm / ice', flood: 'Flooding',
  power: 'Power outage', storm: 'Severe thunderstorm', general: 'General check-in',
}
