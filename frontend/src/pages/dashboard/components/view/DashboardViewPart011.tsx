// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import { DashboardViewPart007 } from './DashboardViewPart007';
import { DashboardViewPart010 } from './DashboardViewPart010';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart011() {
    const model = useDashboardContext();
    return (<Paper className="dashboard-surface patient-details-panel" sx={{ p: { xs: 2, sm: 3 }, px: { xs: 2.5, sm: 4 } }} elevation={0}>
                  <Box className="patient-form-heading">
                    <Box className="patient-form-title-group">
                      <PersonOutlineRoundedIcon aria-hidden="true"/>
                      <Typography className="dashboard-section-title patient-form-title" variant="h6">
                        Patient Details
                      </Typography>
                    </Box>
                    <Box className="patient-form-step">
                      <CheckCircleOutlineRoundedIcon aria-hidden="true"/>
                      <Typography variant="caption">
                        {model.patientId ? 'Step 2 of 2: Add Media' : 'Step 1 of 2: Basic Info'}
                      </Typography>
                    </Box>
                  </Box>
                  {!model.patientId && (<Typography className="patient-form-subtitle">
                      Enter the patient&apos;s information to create a new profile.
                    </Typography>)}
                  <Box className="patient-form-divider"/>
                  <DashboardViewPart007 />

                  <DashboardViewPart010 />
            </Paper>);
}
