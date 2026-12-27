import { Alert, Box, Button, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { DashboardViewPart023 } from './DashboardViewPart023';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart024() {
    const model = useDashboardContext();
    return (<Paper className="dashboard-surface" sx={{ p: 3 }} elevation={0}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between">
              <Box>
                <Typography className="dashboard-section-title" variant="h6" gutterBottom>
                  All studies
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Open any saved study to review its analyzed frames, progress, and report.
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} alignItems="center">
                {model.selectedStudyIds.length ? (
                  <Typography variant="caption" color="text.secondary">
                    {model.selectedStudyIds.length} selected
                  </Typography>
                ) : null}
                <Tooltip title={model.studyListLoading ? 'Refreshing studies' : 'Refresh studies'}>
                  <span>
                    <IconButton
                      aria-label="Refresh studies"
                      onClick={() => model.setStudyListReload((current: number) => current + 1)}
                      disabled={model.studyListLoading}
                    >
                      <RefreshRoundedIcon />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title={model.selectedStudyIds.length ? 'Delete selected studies' : 'Select studies to enable deletion'}>
                  <span>
                    <IconButton
                      aria-label="Delete selected studies"
                      onClick={() => model.setStudyDeleteConfirmOpen(true)}
                      disabled={!model.selectedStudyIds.length || model.busy}
                      sx={{
                        width: 40, height: 40, border: '1px solid #e6b9c0', color: '#b42332',
                        '&.Mui-disabled': { color: '#a65b65', borderColor: '#e6b9c0', opacity: 0.75 },
                      }}
                    >
                      <DeleteOutlineRoundedIcon />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Stack>
            {model.studyListError ? <Alert severity="error" sx={{ mt: 2 }}>{model.studyListError}</Alert> : null}
            {model.studyListLoading ? (<Typography role="status" sx={{ py: 3 }}>Loading studies…</Typography>) : model.studyRows.length ? (<DashboardViewPart023 />) : (<Stack spacing={1} alignItems="flex-start" sx={{ py: 3 }}>
                <Typography fontWeight={700}>No saved studies yet.</Typography>
                <Button variant="contained" onClick={() => model.setTab(0)}>Add study to scan</Button>
              </Stack>)}
          </Paper>);
}
