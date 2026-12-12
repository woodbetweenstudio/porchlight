// Live end-to-end smoke test against a deployed Porchlight backend.
// Usage: BACKEND_URL=... BACKEND_KEY=... node tests/e2e/api-smoke.mjs
import { createClient } from '@aws-amplifygen3/backend-client-js'
const url = process.env.BACKEND_URL, key = process.env.BACKEND_KEY
const mk = () => createClient(url, key, { auth: { authMode: 'token', sessionStore: 'memory' } })
const stamp = Date.now()
const results = []
const ok = (name, cond, extra='') => { results.push([cond, name, extra]); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' :: ' + extra : '')) }
const a = mk(), b = mk(), c = mk()
async function user(cl, tag) {
  const email = 'porchlight+' + tag + stamp + '@example.com', password = 'Porch-test-' + stamp
  const su = await cl.auth.signUp.email({ email, password, name: tag })
  const si = await cl.auth.signIn.email({ email, password })
  return { su, si }
}
const ua = await user(a, 'alice'); ok('sign-up + sign-in (alice)', !ua.si.error && ua.si.data?.session, JSON.stringify(ua.su.error ?? ua.si.error ?? ''))
if (ua.si.error) process.exit(1)
await user(b, 'bob'); await user(c, 'carol')
const anon = await mk().from('neighbors').select('*')
ok('anon cannot read neighbors', !!anon.error || !(anon.data?.length), JSON.stringify(anon.error?.code ?? anon.data))
const circ = await a.from('circles').insert({ name: 'Smoke Test Circle', area_label: 'Portland, TN', lat: 36.58, lon: -86.51 }).select('id, join_code').single()
ok('alice creates circle', !circ.error, JSON.stringify(circ.error ?? ''))
const cid = circ.data.id, code = circ.data.join_code
ok('alice becomes coordinator', !(await a.from('circle_members').insert({ circle_id: cid, role: 'coordinator', display_name: 'Alice' })).error)
const bad = await b.from('circle_members').insert({ circle_id: cid, role: 'volunteer', display_name: 'Bob', join_code: 'WRONG123' })
ok('bob rejected with wrong invite code', !!bad.error)
const evil = await b.from('circle_members').insert({ circle_id: cid, role: 'coordinator', display_name: 'Bob' })
ok('bob cannot self-promote to coordinator', !!evil.error)
ok('bob joins with correct invite code', !(await b.from('circle_members').insert({ circle_id: cid, role: 'volunteer', display_name: 'Bob', join_code: code })).error)
const nb = await a.from('neighbors').insert({ circle_id: cid, name: 'June P.', needs: ['power_dependent','lives_alone'], notes: 'smoke' }).select('id').single()
ok('alice adds neighbor', !nb.error, JSON.stringify(nb.error ?? ''))
const bn = await b.from('neighbors').select('id, name')
ok('bob (member) sees neighbor', bn.data?.length === 1)
const cn = await c.from('neighbors').select('id')
ok('carol (outsider) sees nothing', !cn.error && cn.data.length === 0)
const bc = await b.from('circles').select('id, join_code')
ok('bob can read his circle', bc.data?.length === 1)
const rd = await b.from('rounds').insert({ circle_id: cid, hazard: 'heat', alert_event: 'Extreme Heat Warning' }).select('id').single()
ok('bob starts a round', !rd.error, JSON.stringify(rd.error ?? ''))
const ck = await b.from('checkins').insert({ round_id: rd.data.id, neighbor_id: nb.data.id, status: 'safe', checked_by_name: 'Bob' }).select('id').single()
ok('bob records check-in', !ck.error, JSON.stringify(ck.error ?? ''))
const cc = await c.from('checkins').insert({ round_id: rd.data.id, neighbor_id: nb.data.id, status: 'safe' })
ok('carol cannot check in', !!cc.error)
const seen = await a.from('checkins').select('status, checked_by_name').eq('round_id', rd.data.id)
ok('alice sees bob\'s check-in', seen.data?.length === 1 && seen.data[0].status === 'safe')
ok('alice closes round', !(await a.from('rounds').update({ closed_at: new Date().toISOString() }).eq('id', rd.data.id)).error)
const late = await b.from('checkins').insert({ round_id: rd.data.id, neighbor_id: nb.data.id, status: 'safe' })
ok('check-in refused on closed round', !!late.error)
const del = await b.from('neighbors').delete().eq('id', nb.data.id).select('id')
ok('volunteer cannot delete neighbor', !del.error && del.data.length === 0)
// cleanup: creator deletes the circle (cascades)
ok('cleanup: alice deletes circle', !(await a.from('circles').delete().eq('id', cid)).error)
const failed = results.filter(r => !r[0]).length
console.log(failed ? failed + ' FAILED' : 'ALL ' + results.length + ' PASSED')
process.exit(failed ? 1 : 0)
