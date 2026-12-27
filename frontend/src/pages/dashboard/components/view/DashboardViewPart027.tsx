import { Box, Paper, Stack, Typography } from '@mui/material';
import { ResponsiveActivityChart } from '../charts/ResponsiveActivityChart';
import { DashboardViewPart025 } from './DashboardViewPart025';
import { DashboardViewPart026 } from './DashboardViewPart026';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart027() {
    const model = useDashboardContext();
    return (<Paper className="dashboard-surface analytics-panel analytics-activity-panel" sx={{ p: 3 }} elevation={0}>
                <DashboardViewPart025 />
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Daily AI predictions, prescriptions, and image feedback; {model.filteredTimelineStudyCount}{' '}
                  {model.filteredTimelineStudyCount === 1 ? 'study' : 'studies'} across {model.filteredUserTimeline.length}{' '}
                  {model.filteredUserTimeline.length === 1 ? 'day' : 'days'}. Each study counts once;{' '}
                  {model.doctorPrescriptionCount} prescriptions, {model.thumbUpCount} thumbs up, and{' '}
                  {model.thumbDownCount} thumbs down recorded.
                </Typography>
                <DashboardViewPart026 />
                <Box className="analytics-chart-canvas" sx={{ height: { xs: 340, md: 360 } }}>
                  {!model.hasUserHistory || model.filteredUserTimeline.length === 0 ? (<Stack className="empty-state" alignItems="center" justifyContent="center" spacing={1} sx={{ height: '100%' }}>
                      <Typography fontWeight={800}>No activity yet</Typography>
                      <Typography variant="body2" color="text.secondary" textAlign="center">
                        Completed image analyses will appear here.
                      </Typography>
                    </Stack>) : (<ResponsiveActivityChart data={model.filteredUserTimeline} height="100%"/>)}
                </Box>
            </Paper>);
}
