import { Paper, Stack, Typography } from '@mui/material';
import { DashboardViewPart028 } from './DashboardViewPart028';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart029() {
    const model = useDashboardContext();
    return (<Paper className="dashboard-surface analytics-panel analytics-distribution-panel" sx={{ p: 3, height: '100%' }} elevation={0}>
                {!model.hasUserHistory || model.totalAnalyticsPieItems === 0 ? (<Stack className="empty-state" alignItems="center" justifyContent="center" spacing={1} sx={{ minHeight: 320, p: 3 }}>
                    <Typography fontWeight={800}>No analytics data yet</Typography>
                    <Typography variant="body2" color="text.secondary" textAlign="center">
                      Analyze a study or record prescription/feedback activity to populate this chart.
                    </Typography>
                  </Stack>) : (<DashboardViewPart028 />)}
            </Paper>);
}
