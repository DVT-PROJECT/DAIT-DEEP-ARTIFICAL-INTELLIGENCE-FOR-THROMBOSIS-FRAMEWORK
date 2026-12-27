import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../../lib/api'

const LOGO_INTRO_TIME = 850
const MINIMUM_SPLASH_TIME = 5_000
const HEALTH_CHECK_INTERVAL = 1_000

export function useLoadingStartup() {
  const [ready, setReady] = useState(false)
  const [logoIntro, setLogoIntro] = useState(true)
  const [backendReady, setBackendReady] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [status, setStatus] = useState('Connecting to the DAIT service...')

  useEffect(() => {
    const startedAt = Date.now()
    let finished = false
    let finishTimer = 0
    let healthTimer = 0
    let progressTimer = 0
    let introTimer = 0
    let connected = false
    let checking = false

    const checkBackend = async () => {
      if (connected || checking) return
      checking = true
      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 8_000)
      try {
        const response = await fetch(`${API_BASE_URL}/health`, {
          cache: 'no-store', signal: controller.signal,
        })
        if (response.ok) {
          connected = true
          setBackendReady(true)
          setStatus('Preparing your workplace...')
          window.clearInterval(healthTimer)
          finishTimer = window.setTimeout(() => {
            if (!finished) {
              window.clearInterval(progressTimer)
              finishTimer = window.setTimeout(() => {
                if (!finished) setReady(true)
              }, 420)
            }
          }, Math.max(0, MINIMUM_SPLASH_TIME - (Date.now() - startedAt)))
        } else {
          setStatus('Getting your workplace ready...')
        }
      } catch {
        const elapsed = Date.now() - startedAt
        setStatus(elapsed < 4_000
          ? 'Connecting to the DAIT service...'
          : elapsed < 12_000
            ? 'Starting your clinical workspace...'
            : 'Your workplace is taking longer than usual to prepare. Still working...')
      } finally {
        window.clearTimeout(timeout)
        checking = false
      }
    }

    void checkBackend()
    healthTimer = window.setInterval(() => { void checkBackend() }, HEALTH_CHECK_INTERVAL)
    introTimer = window.setTimeout(() => setLogoIntro(false), LOGO_INTRO_TIME)
    progressTimer = window.setInterval(
      () => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1_000)), 1_000,
    )
    return () => {
      finished = true
      window.clearInterval(healthTimer)
      window.clearInterval(progressTimer)
      window.clearTimeout(introTimer)
      window.clearTimeout(finishTimer)
    }
  }, [])

  return { ready, logoIntro, backendReady, elapsedSeconds, status }
}
