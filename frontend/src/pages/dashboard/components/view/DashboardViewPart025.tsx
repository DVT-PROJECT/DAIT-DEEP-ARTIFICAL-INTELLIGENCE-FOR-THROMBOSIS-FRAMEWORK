import { useState } from 'react';
import { Box, Button, CircularProgress, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ZoomOutMapRoundedIcon from '@mui/icons-material/ZoomOutMapRounded';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart025() {
    const model = useDashboardContext();
    const [refreshing, setRefreshing] = useState(false);
    async function refreshActivity() {
        const filter = model.appliedAnalyticsFilter;
        setRefreshing(true);
        try {
            await model.refreshMetrics({
                patientId: filter.range === 'patient' ? filter.patientId : '',
                year: filter.range === 'year' ? filter.year : '',
                month: filter.range === 'month' ? filter.month : '',
                date: filter.range === 'date' ? filter.date : '',
            });
        }
        finally {
            setRefreshing(false);
        }
    }
    return (<Stack className="analytics-panel-heading" direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1} sx={{ mb: 0.5 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
                    <TrendingUpRoundedIcon color="primary"/>
                    <Typography variant="h6" fontWeight={800}>Analysis activity</Typography>
                  </Stack>
                  <Box sx={{ flex: 1 }}/>
                  <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={0.75} sx={{ flexShrink: 0 }}>
                    <IconButton aria-label="Reset analytics filters" onClick={() => void model.resetAnalytics()}>
                      <RestartAltRoundedIcon />
                    </IconButton>
                    <Tooltip title="Refresh analysis activity">
                      <span>
                        <IconButton
                          aria-label="Refresh analysis activity"
                          onClick={() => void refreshActivity()}
                          disabled={refreshing}
                          sx={{
                            color: '#1769aa',
                            backgroundColor: '#eff6ff',
                            border: '1px solid #b8d5ea',
                            '&:hover': { backgroundColor: '#dbeafe' },
                          }}
                        >
                          {refreshing ? <CircularProgress size={20} /> : <RefreshRoundedIcon />}
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Button className="analytics-expand-button" size="small" variant="contained" startIcon={<ZoomOutMapRoundedIcon />} onClick={() => model.setLineChartOpen(true)} disabled={!model.hasUserHistory || model.userTimeline.length === 0} aria-label="View analysis activity chart larger">
                      Full screen
                    </Button>
                  </Stack>
                </Stack>);
}
