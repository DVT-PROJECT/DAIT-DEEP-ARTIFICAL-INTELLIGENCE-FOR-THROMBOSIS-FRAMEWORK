// @ts-nocheck
import Grid from '@mui/material/GridLegacy';
import { DashboardViewPart002 } from './DashboardViewPart002';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart003() {
    const model = useDashboardContext();
    return (<Grid item xs={12} sm={6} md={4}>
                      <DashboardViewPart002 />
                    </Grid>);
}
