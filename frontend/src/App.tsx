import { useEffect } from 'react'
import { AppErrorBoundary } from './app/AppErrorBoundary'
import { AuthenticatedRoutes } from './app/AuthenticatedRoutes'
import { useAuthState } from './app/useAuthState'
import { DesktopTitleBar } from './components/DesktopTitleBar'

function App() {
  const [auth, setAuth] = useAuthState()

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (!['b', 'f', 'r'].includes(key)) return
      event.preventDefault()
      if (key === 'b') window.history.back()
      if (key === 'f') window.history.forward()
      if (key === 'r') window.location.reload()
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  return (
    <AppErrorBoundary>
      <div className={window.daitDesktop ? 'desktop-app' : undefined}>
        <DesktopTitleBar />
        <AuthenticatedRoutes
          key={auth?.user.email.trim().toLowerCase() ?? 'anonymous'}
          auth={auth}
          setAuth={setAuth}
        />
      </div>
    </AppErrorBoundary>
  )
}

export default App
