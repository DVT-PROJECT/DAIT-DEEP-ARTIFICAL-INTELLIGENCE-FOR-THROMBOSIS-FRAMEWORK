import { Box, Dialog, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { DistributionPieChart } from '../charts/DistributionPieChart';
import { useDashboardContext } from '../../DashboardContext';

export function DashboardViewPart054() {
  const model = useDashboardContext();
  return (
    <Dialog
      open={model.pieChartOpen}
      onClose={() => model.setPieChartOpen(false)}
      fullScreen
      fullWidth
      maxWidth="lg"
      aria-labelledby="analytics-distribution-chart-dialog-title"
    >
      <DialogTitle id="analytics-distribution-chart-dialog-title" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        AI outcomes by gender + actions
        <Box sx={{ flex: 1 }} />
        <IconButton aria-label="Close enlarged gender study chart" onClick={() => model.setPieChartOpen(false)}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary">
          Slices include AI study outcomes by gender, prescriptions, and image feedback.
          Percentages compare all recorded entries.
        </Typography>
        <Box sx={{ height: 'calc(100vh - 160px)', position: 'relative', mt: 1 }}>
          <DistributionPieChart
            data={model.analyticsDistributionData}
            total={model.totalAnalyticsPieItems}
            height="100%"
            expanded
          />
        </Box>
      </DialogContent>
    </Dialog>
  );
}
