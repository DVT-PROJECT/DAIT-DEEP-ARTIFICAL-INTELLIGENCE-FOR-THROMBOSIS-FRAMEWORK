import { Button, MenuItem, Stack, TextField } from '@mui/material';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import type { HistoryRow } from '../../types/records';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart026() {
    const model = useDashboardContext();
    return (<Stack className="analytics-filter-bar" direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }} sx={{ mb: 2 }}>
                  <TextField select size="small" label="Time range" value={model.analyticsRange} onChange={(event) => model.setAnalyticsRange(event.target.value as 'all' | 'year' | 'month' | 'date' | 'patient')} sx={{ minWidth: 150 }}>
                    <MenuItem value="all">All time</MenuItem>
                    <MenuItem value="year">Specific year</MenuItem>
                    <MenuItem value="month">Specific month</MenuItem>
                    <MenuItem value="date">Specific date</MenuItem>
                    <MenuItem value="patient">Specific patient</MenuItem>
                  </TextField>
                  {model.analyticsRange === 'year' ? (<TextField size="small" label="Year" type="number" value={model.analyticsYear} onChange={(event) => model.setAnalyticsYear(event.target.value)} inputProps={{ min: 1900, max: new Date().getFullYear(), step: 1 }} sx={{ minWidth: 120 }}/>) : null}
                  {model.analyticsRange === 'month' ? (<TextField size="small" label="Month" type="month" value={model.analyticsMonth} onChange={(event) => {
                model.setAnalyticsMonth(event.target.value);
                if (event.target.value)
                    model.setAnalyticsYear(event.target.value.slice(0, 4));
            }} sx={{ minWidth: 150 }} InputProps={{
                startAdornment: (<CalendarMonthRoundedIcon sx={{ mr: 0.75, color: '#087e8b', fontSize: 20 }}/>),
            }} inputProps={{ 'aria-label': 'Select month and year' }}/>) : null}
                  {model.analyticsRange === 'date' ? (<TextField size="small" label="Date" type="date" value={model.analyticsDate} onChange={(event) => model.setAnalyticsDate(event.target.value)} InputLabelProps={{ shrink: true }} sx={{ minWidth: 170 }}/>) : null}
                  {model.analyticsRange === 'patient' ? (<TextField select size="small" label="Patient" value={model.analyticsPatientId} onChange={(event) => model.setAnalyticsPatientId(event.target.value === '' ? '' : Number(event.target.value))} disabled={model.historyRows.length === 0} helperText={model.historyRows.length === 0 ? 'Add a patient to filter by patient.' : undefined} sx={{ minWidth: 190 }}>
                      {model.historyRows.length === 0 ? (<MenuItem value="" disabled>No patients available</MenuItem>) : null}
                      {model.historyRows.map((row: HistoryRow) => (<MenuItem key={row.patient_id} value={row.patient_id}>
                          {row.full_name} · {row.dait_patient_id}
                        </MenuItem>))}
                    </TextField>) : null}
                  <Button variant="contained" startIcon={<FilterAltRoundedIcon />} disabled={model.analyticsRange !== 'all'
            && ((model.analyticsRange === 'year' && !model.analyticsYear)
                || (model.analyticsRange === 'month' && !model.analyticsMonth)
                || (model.analyticsRange === 'date' && !model.analyticsDate)
                || (model.analyticsRange === 'patient' && model.analyticsPatientId === ''))} onClick={async () => {
            model.setAppliedAnalyticsFilter({
                range: model.analyticsRange,
                year: model.analyticsYear,
                month: model.analyticsMonth,
                date: model.analyticsDate,
                patientId: model.analyticsPatientId,
            });
            await model.refreshMetrics({
                patientId: model.analyticsRange === 'patient' ? model.analyticsPatientId : '',
                year: model.analyticsRange === 'year' ? model.analyticsYear : '',
                month: model.analyticsRange === 'month' ? model.analyticsMonth : '',
                date: model.analyticsRange === 'date' ? model.analyticsDate : '',
            });
        }}>
                    Apply filters
                  </Button>
                </Stack>);
}
