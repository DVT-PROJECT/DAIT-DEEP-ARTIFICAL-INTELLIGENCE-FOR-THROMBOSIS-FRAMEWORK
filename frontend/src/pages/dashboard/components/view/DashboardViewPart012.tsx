// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { DashboardViewPart011 } from './DashboardViewPart011';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart012() {
    const model = useDashboardContext();
    return (<>
            <DashboardViewPart011 />

            {/* Latest study */}
            {model.completedBatches.length > 0 && (<Paper className="dashboard-surface" sx={{ p: 3 }} elevation={0}>
                <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
                  <Typography className="dashboard-section-title" variant="h6" gutterBottom>
                    Completed image sets
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  Review the images and findings in each saved set.
                </Typography>
                <Stack className="completed-image-sets" direction="row" spacing={1} useFlexGap flexWrap="wrap">
                  {model.completedBatches.map((batch, index) => (<Button key={batch.studyId} variant="outlined" onClick={() => model.nav(`/study/${batch.studyId}`)}>
                      Review set {index + 1} · {batch.itemCount} queued item{batch.itemCount === 1 ? '' : 's'}
                    </Button>))}
                </Stack>
              </Paper>)}
          </>);
}
