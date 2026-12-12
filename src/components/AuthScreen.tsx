import { useState } from 'react'
import type { Store } from '../lib/store'
import type { User } from '../lib/types'

export default function AuthScreen({ store, onSignedIn, onDemo }: { store: Store; onSignedIn: (u: User) => void; onDemo: () => void }) {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null)
    try {
      if (mode === 'up') {
        const r = await store.signUp(email, password, name)
        if (r.needsVerification) { setMsg({ kind: 'ok', text: 'Check your email for a link to confirm your account, then sign in.' }); setMode('in'); return }
      } else {
        await store.signIn(email, password)
      }
      const u = await store.currentUser()
      if (u) onSignedIn(u)
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    } finally { setBusy(false) }
  }

  return (
    <div className="hero">
      <section className="hero-copy">
        <h1>When the sirens go off, who checks on Miss June?</h1>
        <p className="lead">
          Porchlight helps churches, block clubs and volunteer groups make sure every vulnerable neighbor gets a check-in
          during tornado warnings, heat waves, ice storms and power outages. It watches live National Weather Service alerts
          for your area, puts the most at-risk people at the top of the list, and shows who's been reached.
        </p>
        <button className="btn btn-ghost" onClick={onDemo}>Try the demo, no account needed →</button>
      </section>
      <form className="card auth" onSubmit={submit}>
        <h2>{mode === 'in' ? 'Sign in' : 'Create your account'}</h2>
        {mode === 'up' && (
          <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" /></label>
        )}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label>Password<input type="password" value={password} minLength={8} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></label>
        {msg && <p className={msg.kind === 'error' ? 'error' : 'ok'} role="status">{msg.text}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>
      </form>
    </div>
  )
}
