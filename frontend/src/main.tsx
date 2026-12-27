import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { CssBaseline, ThemeProvider } from '@mui/material'
import { theme } from './theme'
import { BrowserRouter, HashRouter } from 'react-router-dom'

import { DesktopHeartbeat } from './components/DesktopHeartbeat'

const Router = window.daitDesktop ? HashRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <DesktopHeartbeat />
        <App />
      </Router>
    </ThemeProvider>
  </StrictMode>,
)
