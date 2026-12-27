import { Alert, Box, Paper, Tab, Tabs, Typography } from '@mui/material';
import type { AuthState } from '../../../lib/auth';

type Props = { auth: AuthState; error: string | null; tab: number; setTab: (tab: number) => void };

export function DashboardTopBar({ auth, error, tab, setTab }: Props) {
  const fullName = auth.user.role === 'radiologist' || auth.user.role === 'doctor'
    ? `Dr. ${auth.user.full_name.replace(/^(?:(?:Dr|Doctor|Mr|Mister|Mrs|Ms|Miss|Prof|Professor|Sir)\.?\s+)+/i, '').trim()}`
    : auth.user.full_name;
  return (
    <>
      <Box className="dashboard-hero">
        <Typography variant="h5" sx={{
          fontWeight: 800, color: '#071923', fontSize: { xs: '1.2rem', sm: '1.5rem' }, lineHeight: 1.25,
        }}>
          {`Welcome, ${fullName}`}
        </Typography>
        <Typography sx={{ color: '#102f3a', fontWeight: 700 }}>
          Vascular Care Professionals · AI workspace
        </Typography>
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      <Paper className="dashboard-tabs dashboard-surface" sx={{ p: 1 }} elevation={0}>
        <Tabs
          value={tab}
          onChange={(_, value) => setTab(value)}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          TabIndicatorProps={{ sx: { transition: 'none' } }}
          sx={{ '& .MuiTab-root': { textTransform: 'none', fontWeight: 600 } }}
        >
          <Tab value={0} label="Scan (S)" title="Add a patient and analyze ultrasound media · S" disableRipple />
          <Tab value={1} label="Studies (R)" title="Browse and review all saved studies · R" disableRipple />
          <Tab value={2} label="Analytics (A)" title="Review scan counts and trends over time · A" disableRipple />
          <Tab value={3} label="History (H)" title="Browse saved patient records and reports · H" disableRipple />
        </Tabs>
      </Paper>
    </>
  );
}
