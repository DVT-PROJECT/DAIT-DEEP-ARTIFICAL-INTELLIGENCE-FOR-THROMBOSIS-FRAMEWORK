import { useCallback } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { saveAuth, type AuthState } from '../lib/auth'
import { Loading } from '../pages/Loading'
import { Login } from '../pages/Login'
import { Signup } from '../pages/Signup'
import { ForgotPassword } from '../pages/ForgotPassword'
import { Dashboard } from '../pages/Dashboard'
import { StudyResults } from '../pages/StudyResults'
import { ProfilePage } from '../pages/profile/ProfilePage'
import { useScannerCapture } from './useScannerCapture'
import { useLogoutShortcut } from './useLogoutShortcut'

type Props = {
  auth: AuthState | null
  setAuth: (auth: AuthState | null) => void
}

export function AuthenticatedRoutes({ auth, setAuth }: Props) {
  const location = useLocation()
  const scanner = useScannerCapture(auth)
  const activeMonitorStudy = location.pathname === `/study/${scanner.scannerSession?.studyId}`
  const isAuthed = !!auth?.token
  const logout = useCallback(() => { saveAuth(null); setAuth(null) }, [setAuth])

  useLogoutShortcut(isAuthed, logout)

  return (
    <Routes>
      <Route path="/" element={<Loading />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route
        path="/profile"
        element={isAuthed && auth ? (
          <ProfilePage
            auth={auth}
            onLogout={logout}
            onNameUpdated={(fullName) => {
              const updated = { ...auth, user: { ...auth.user, full_name: fullName } }
              saveAuth(updated)
              setAuth(updated)
            }}
          />
        ) : <Navigate to="/login" replace />}
      />
      <Route
        path="/app"
        element={isAuthed && auth ? (
          <Dashboard
            auth={auth}
            scannerSession={scanner.scannerSession}
            continuationStatus={scanner.continuationStatus}
            onScannerSessionChange={scanner.handleScannerSessionChange}
            onLogout={logout}
          />
        ) : <Navigate to="/login" replace />}
      />
      <Route
        path="/study/:id"
        element={isAuthed && auth ? (
          <StudyResults
            userEmail={auth.user.email}
            studyDataVersion={scanner.studyDataVersion}
            onContinueCapture={activeMonitorStudy ? scanner.continueScannerCapture : undefined}
            onScanBatchStudyChanged={scanner.setScannerStudyId}
            onToggleFolderMonitoring={
              scanner.scannerSession?.localPath
                && location.pathname === `/study/${scanner.scannerSession.studyId}`
                ? scanner.toggleLocalPathMonitoring
                : undefined
            }
            onStopFolderMonitoring={
              scanner.scannerSession?.localPath
                && location.pathname === `/study/${scanner.scannerSession.studyId}`
                ? scanner.stopLocalPathMonitoring
                : undefined
            }
            watchingFolder={activeMonitorStudy && Boolean(scanner.scannerSession?.folder
              || (scanner.scannerSession?.localPath && !scanner.scannerSession.localWatchPaused
                && !scanner.continuationStatus.error))}
            queuedFrameCount={
              location.pathname === `/study/${scanner.scannerSession?.studyId}`
                ? scanner.scannerSession?.pendingFrames?.length ?? 0
                : 0
            }
            continueScanBusy={activeMonitorStudy && scanner.continuationStatus.active}
            continueScanProgress={activeMonitorStudy ? scanner.continuationStatus.progress : undefined}
            continueScanDetail={activeMonitorStudy ? scanner.continuationStatus.detail : ''}
            continueScanError={activeMonitorStudy
              ? scanner.scannerSession?.localMonitorError ?? scanner.continuationStatus.error
              : null}
          />
        ) : <Navigate to="/login" replace />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
