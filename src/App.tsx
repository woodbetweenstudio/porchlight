import { useEffect, useMemo, useState } from 'react'
import type { Store } from './lib/store'
import type { Circle, User } from './lib/types'
import { backendConfigured, createBackendStore } from './lib/backendStore'
import { createDemoStore, resetDemo } from './lib/demoStore'
import AuthScreen from './components/AuthScreen'
import CirclePicker from './components/CirclePicker'
import CircleHome from './components/CircleHome'

function pickStore(): Store {
  const params = new URLSearchParams(window.location.search)
  if (params.get('demo') === '1' || !backendConfigured()) return createDemoStore()
  return createBackendStore()
}

export default function App() {
  const store = useMemo(pickStore, [])
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [circle, setCircle] = useState<Circle | null>(null)

  useEffect(() => { store.currentUser().then(setUser).catch(() => setUser(null)) }, [store])

  const goDemo = () => { window.location.search = '?demo=1' }
  const leaveDemo = () => { window.location.search = '' }

  return (
    <div className="shell">
      <header className="topbar">
        <button className="brand" onClick={() => setCircle(null)} aria-label="Porchlight home">
          <img src="/porchlight.svg" alt="" width={30} height={30} />
          <span>Porchlight</span>
        </button>
        <div className="topbar-right">
          {store.mode === 'demo' ? (
            <>
              <span className="badge badge-demo" title="Demo data lives only in this browser">Demo mode</span>
              <button className="link" onClick={() => { resetDemo(); window.location.reload() }}>Reset demo</button>
              {backendConfigured() && <button className="link" onClick={leaveDemo}>Use real account</button>}
            </>
          ) : user ? (
            <>
              <span className="muted small">{user.name}</span>
              <button className="link" onClick={async () => { await store.signOut(); setUser(null); setCircle(null) }}>Sign out</button>
            </>
          ) : null}
        </div>
      </header>

      <main className="content">
        {user === undefined ? (
          <p className="muted center">Loading…</p>
        ) : !user ? (
          <AuthScreen store={store} onSignedIn={setUser} onDemo={goDemo} />
        ) : !circle ? (
          <CirclePicker store={store} user={user} onOpen={setCircle} />
        ) : (
          <CircleHome store={store} user={user} circle={circle} />
        )}
      </main>

      <footer className="footer muted small">
        Weather alerts from the U.S. National Weather Service (api.weather.gov). Porchlight is a coordination tool, not an emergency service: in danger, call 911.
        <br />Built on AWS Amplify by Wood Between Studio · <a href="https://github.com/woodbetweenstudio/porchlight">Source (MIT)</a>
      </footer>
    </div>
  )
}
