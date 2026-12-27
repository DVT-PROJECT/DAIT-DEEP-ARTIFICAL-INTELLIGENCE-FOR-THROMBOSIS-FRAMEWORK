import { Typography } from '@mui/material';
import { DashboardViewPart017 } from './DashboardViewPart017';
import { DashboardViewPart022 } from './DashboardViewPart022';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart023() {
    const model = useDashboardContext();
    return (<>
                <DashboardViewPart017 />
                {model.filteredStudyRows.length ? (<DashboardViewPart022 />) : (<Typography role="status" color="text.secondary" sx={{ py: 3 }}>
                    No studies match the current search and filter.
                  </Typography>)}
              </>);
}
