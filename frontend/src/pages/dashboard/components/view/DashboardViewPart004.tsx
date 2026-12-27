// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import MonitorWeightRoundedIcon from '@mui/icons-material/MonitorWeightRounded';
import ArrowDropDownRoundedIcon from '@mui/icons-material/ArrowDropDownRounded';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart004() {
    const model = useDashboardContext();
    return (<Stack direction="row" spacing={0} alignItems="flex-start">
                          <TextField id="patient-weight-input" size="small" fullWidth required className="patient-measurement-value" type="number" inputProps={{ min: model.weightMin, max: model.weightMax, step: 0.1 }} value={model.weightInputValue} onChange={(event) => {
            const value = event.target.value === '' ? '' : Number(event.target.value) * model.weightUnitInKg;
            model.setWeightKg(value);
        }} placeholder="Enter weight" error={(model.patientCreateAttempted && !model.isWeightValid) || (model.weightKg !== '' && !model.isWeightValid)} helperText={(model.patientCreateAttempted && model.weightKg === '')
            ? 'Weight is required.'
            : model.weightKg !== '' && !model.isWeightValid
                ? `Enter ${model.weightMin.toFixed(1)}–${model.weightMax.toFixed(1)} ${model.weightUnit}.`
                : undefined} InputProps={{
            startAdornment: (<InputAdornment position="start">
                                  <MonitorWeightRoundedIcon fontSize="small"/>
                                </InputAdornment>),
        }} disabled={!!model.patientId}/>
                          <TextField select size="small" className="patient-measurement-unit" value={model.weightUnit} onChange={(event) => {
            if (event.target.value === 'kg' || event.target.value === 'lb') {
                model.setWeightUnit(event.target.value);
            }
        }} inputProps={{ 'aria-label': 'Weight unit' }} SelectProps={{ native: true, IconComponent: ArrowDropDownRoundedIcon }} sx={{
            width: 84,
            '& .MuiOutlinedInput-root': { backgroundColor: '#ffffff' },
            '& .MuiNativeSelect-select': {
                backgroundColor: '#ffffff',
                color: '#111827',
                colorScheme: 'only light',
            },
            '& .MuiNativeSelect-icon': { color: '#111827' },
            '& option': { backgroundColor: '#ffffff', color: '#111827' },
        }} disabled={!!model.patientId}>
                            <option value="kg">kg</option>
                            <option value="lb">lb</option>
                          </TextField>
                        </Stack>);
}
