import { useCallback, useState, type PropsWithChildren } from 'react'
import { Box, Container, Toolbar } from '@mui/material'
import bodyUrl from '../assets/body.jpg'
import { QuickTutorialDialog } from './layout/QuickTutorialDialog'
import { WorkspaceFooter } from './layout/WorkspaceFooter'
import { WorkspaceHeader } from './layout/WorkspaceHeader'

type Props = PropsWithChildren<{
  title?: string
  userEmail: string
  onLogout?: () => void
  onReturnToDashboard?: () => void
}>

export function AppLayout({ title = 'DAIT', userEmail, onLogout, onReturnToDashboard, children }: Props) {
  const [tutorialOpen, setTutorialOpen] = useState(false)
  const [tutorialStep, setTutorialStep] = useState(0)
  const closeTutorial = () => {
    setTutorialOpen(false)
    setTutorialStep(0)
  }
  const openTutorial = useCallback(() => {
    setTutorialStep(0)
    setTutorialOpen(true)
  }, [])

  return (
    <Box sx={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative',
      backgroundColor: '#edf4fa',
      backgroundImage: `linear-gradient(rgba(242, 247, 252, 0.62), rgba(242, 247, 252, 0.72)), url(${bodyUrl})`,
      backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat',
      backgroundAttachment: 'fixed',
      '&::before': {
        content: '""', position: 'absolute', inset: 0,
        backgroundImage: 'linear-gradient(rgba(205,211,216,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(205,211,216,0.025) 1px, transparent 1px)',
        backgroundSize: '52px 52px', opacity: 0.2, pointerEvents: 'none',
      },
    }}>
      <WorkspaceHeader title={title} userEmail={userEmail}
        onLogout={onLogout} onOpenTutorial={openTutorial} onReturnToDashboard={onReturnToDashboard} />
      <Toolbar sx={{ minHeight: { xs: 58, sm: 64 } }} aria-hidden="true" />
      <Container sx={{ py: { xs: 2, sm: 3 }, px: { xs: 1.5, sm: 2 }, flex: 1, position: 'relative', zIndex: 1 }}>
        {children}
      </Container>
      <QuickTutorialDialog
        open={tutorialOpen} step={tutorialStep} onClose={closeTutorial}
        onStepChange={setTutorialStep}
      />
      <WorkspaceFooter />
    </Box>
  )
}
