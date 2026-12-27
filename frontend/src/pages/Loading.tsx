import { Splash } from './Splash'
import { LoadingIntro } from './loading/LoadingIntro'
import { LoadingStatus } from './loading/LoadingStatus'
import { useLoadingStartup } from './loading/useLoadingStartup'
import '../styles/Loading.css'

export function Loading() {
  const state = useLoadingStartup()
  if (state.ready) return <Splash />
  if (state.logoIntro) return <LoadingIntro />
  return <LoadingStatus backendReady={state.backendReady} status={state.status}
    elapsedSeconds={state.elapsedSeconds} />
}
