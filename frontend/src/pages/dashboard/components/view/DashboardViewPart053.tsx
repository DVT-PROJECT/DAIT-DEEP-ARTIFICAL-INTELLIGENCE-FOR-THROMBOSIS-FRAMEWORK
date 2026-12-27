import { Box, Dialog, DialogContent, DialogTitle, IconButton } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { ResponsiveActivityChart } from '../charts/ResponsiveActivityChart';
import { useDashboardContext } from '../../DashboardContext';

export function DashboardViewPart053() {
  const model = useDashboardContext();
  return (
    <Dialog
      open={model.lineChartOpen}
      onClose={() => model.setLineChartOpen(false)}
      fullScreen
      fullWidth
      maxWidth="lg"
      aria-labelledby="activity-chart-dialog-title"
    >
      <DialogTitle id="activity-chart-dialog-title" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        Study results by day
        <Box sx={{ flex: 1 }} />
        <IconButton aria-label="Close enlarged chart" onClick={() => model.setLineChartOpen(false)}>
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Box sx={{ height: 'calc(100vh - 128px)' }}>
          <ResponsiveActivityChart data={model.filteredUserTimeline} expanded height="100%" />
        </Box>
      </DialogContent>
    </Dialog>
  );
}
