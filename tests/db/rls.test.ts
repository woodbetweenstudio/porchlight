// Applies migrations/ to an in-process Postgres (PGlite) with a stand-in for the
// Amplify Gen 3 auth schema, then checks row level security as three users.
import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const db = new PGlite()
const A = 'user_alice', B = 'user_bob', C = 'user_carol'

async function as<T = any>(uid: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec("reset role; select set_config('request.uid', '" + (uid ?? '') + "', false);")
  await db.exec(uid ? 'set role authenticated' : 'set role anon')
  try { return (await db.query<T>(sql, params)).rows } finally { await db.exec('reset role') }
}

beforeAll(async () => {
  await db.exec(String.raw`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth."user" (id text primary key);
    create function auth.uid() returns text language sql stable as $$ select nullif(current_setting('request.uid', true), '') $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    grant usage on schema public to anon, authenticated;
    insert into auth."user" values ('user_alice'), ('user_bob'), ('user_carol');
  `)
  const dir = join(__dirname, '../../migrations')
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(dir, f), 'utf8'))
  }
}, 60000)

describe('row level security', () => {
  let circleId = '', code = '', neighborId = '', roundId = ''

  it('creator makes a circle and becomes coordinator', async () => {
    const [c] = await as(A, "insert into public.circles (name, area_label, lat, lon) values ('Maple St', 'Portland, TN', 36.58, -86.51) returning id, join_code")
    circleId = c.id; code = c.join_code
    await as(A, "insert into public.circle_members (circle_id, role, display_name) values ($1, 'coordinator', 'Alice')", [circleId])
    const rows = await as(A, 'select * from public.circle_members')
    expect(rows).toHaveLength(1)
  })

  it('a stranger cannot make themselves coordinator or join without the code', async () => {
    await expect(as(B, "insert into public.circle_members (circle_id, role) values ($1, 'coordinator')", [circleId])).rejects.toThrow()
    await expect(as(B, "insert into public.circle_members (circle_id, role, join_code) values ($1, 'volunteer', 'WRONG')", [circleId])).rejects.toThrow()
    expect(await as(B, 'select * from public.circles')).toHaveLength(0)
  })

  it('members see neighbors; outsiders and anon see nothing', async () => {
    const [n] = await as(A, "insert into public.neighbors (circle_id, name, needs) values ($1, 'Mrs. June P.', '{power_dependent,lives_alone}') returning id", [circleId])
    neighborId = n.id
    await as(B, "insert into public.circle_members (circle_id, role, display_name, join_code) values ($1, 'volunteer', 'Bob', $2)", [circleId, code.toLowerCase()])
    expect(await as(B, 'select * from public.neighbors')).toHaveLength(1)
    expect(await as(C, 'select * from public.neighbors')).toHaveLength(0)
    await expect(as(null, 'select * from public.neighbors')).rejects.toThrow(/permission denied/)
  })

  it('volunteers record check-ins only in open rounds of their circle', async () => {
    const [r] = await as(B, "insert into public.rounds (circle_id, hazard, alert_event) values ($1, 'heat', 'Extreme Heat Warning') returning id", [circleId])
    roundId = r.id
    await as(B, "insert into public.checkins (round_id, neighbor_id, status, checked_by_name) values ($1, $2, 'safe', 'Bob')", [roundId, neighborId])
    await expect(as(C, "insert into public.checkins (round_id, neighbor_id, status) values ($1, $2, 'safe')", [roundId, neighborId])).rejects.toThrow()
    await as(A, 'update public.rounds set closed_at = now() where id = $1', [roundId])
    await expect(as(B, "insert into public.checkins (round_id, neighbor_id, status) values ($1, $2, 'safe')", [roundId, neighborId])).rejects.toThrow()
    expect(await as(A, 'select * from public.checkins')).toHaveLength(1)
  })

  it('volunteers cannot delete neighbors or edit the join code; coordinator can delete', async () => {
    expect(await as(B, 'delete from public.neighbors where id = $1 returning id', [neighborId])).toHaveLength(0)
    await expect(as(A, "update public.circles set join_code = 'X' where id = $1", [circleId])).rejects.toThrow(/permission denied/)
    expect(await as(A, 'delete from public.neighbors where id = $1 returning id', [neighborId])).toHaveLength(1)
  })
})
