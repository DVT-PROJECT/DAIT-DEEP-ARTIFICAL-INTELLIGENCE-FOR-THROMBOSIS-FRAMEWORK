import { Box, Button, Stack, Typography } from '@mui/material';
import ZoomOutMapRoundedIcon from '@mui/icons-material/ZoomOutMapRounded';
import { DistributionPieChart } from '../charts/DistributionPieChart';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart028() {
    const model = useDashboardContext();
    return (<>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 0.5 }}>
                      <Typography variant="h6" fontWeight={800}>AI outcomes by gender + actions</Typography>
                      <Button className="analytics-expand-button" size="small" variant="outlined" startIcon={<ZoomOutMapRoundedIcon />} onClick={() => model.setPieChartOpen(true)} aria-label="View study outcomes by gender chart larger">
                        Full screen
                      </Button>
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      Slices include AI study outcomes by gender and saved study feedback. Thrombus counts as thumbs up; Non-thrombus counts as thumbs down.
                      Percentages compare all recorded entries; hover for counts.
                    </Typography>
                    <Box sx={{ height: { xs: 340, md: 360 }, position: 'relative', minWidth: 0 }}>
                        <DistributionPieChart data={model.analyticsDistributionData}
                          total={model.totalAnalyticsPieItems} height="100%"/>
                    </Box>
                  </>);
}
