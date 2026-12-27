// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded';
import ArrowDropDownRoundedIcon from '@mui/icons-material/ArrowDropDownRounded';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart001() {
    const model = useDashboardContext();
    return (<Stack direction="row" spacing={1} alignItems="flex-start">
                          <TextField id="patient-height-input" size="small" fullWidth required className="patient-measurement-value" type="number" inputProps={{ min: model.heightMin, max: model.heightMax, step: model.heightUnit === 'ft' ? 0.01 : 0.1 }} value={model.heightInputValue} onChange={(event) => {
            const value = event.target.value === '' ? '' : Number(event.target.value) * model.heightUnitInCm;
            model.setHeightCm(value);
        }} placeholder="Enter height" error={(model.patientCreateAttempted && !model.isHeightValid) || (model.heightCm !== '' && !model.isHeightValid)} helperText={(model.patientCreateAttempted && model.heightCm === '')
            ? 'Height is required.'
            : model.heightCm !== '' && !model.isHeightValid
                ? `Enter ${model.heightMin.toFixed(model.heightDisplayPrecision)}–${model.heightMax.toFixed(model.heightDisplayPrecision)} ${model.heightUnit}.`
                : undefined} InputProps={{
            startAdornment: (<InputAdornment position="start">
                                  <StraightenRoundedIcon fontSize="small"/>
                                </InputAdornment>),
        }} disabled={!!model.patientId}/>
                          <TextField select size="small" className="patient-measurement-unit" value={model.heightUnit} onChange={(event) => {
            if (event.target.value === 'ft' || event.target.value === 'in') {
                model.setHeightUnit(event.target.value);
            }
        }} inputProps={{ 'aria-label': 'Height unit' }} SelectProps={{ native: true, IconComponent: ArrowDropDownRoundedIcon }} sx={{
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
                            <option value="ft">ft</option>
                            <option value="in">in</option>
                          </TextField>
                        </Stack>);
}
