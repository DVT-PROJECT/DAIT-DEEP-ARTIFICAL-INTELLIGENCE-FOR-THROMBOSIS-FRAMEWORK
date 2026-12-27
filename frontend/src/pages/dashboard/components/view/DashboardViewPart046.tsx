import { Stack, Typography } from '@mui/material';
import { LOCAL_DIRECTORY_PREVIEW_LIMIT } from '../../constants';
import { DashboardViewPart045 } from './DashboardViewPart045';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart046() {
    const model = useDashboardContext();
    const selectedCount = model.selectedLocalPaths.size;
    return (<Stack direction="row" spacing={0.5} alignItems="center" justifyContent="space-between" sx={{ mt: 0.5 }}>
                  <Typography variant="caption" sx={{ color: '#475569' }}>
                    {model.matchingLocalEntries.length} matching file{model.matchingLocalEntries.length === 1 ? '' : 's'}
                    {' · '}
                    {model.matchingLocalEntries.length === 0
            ? '0 of 0 shown'
            : `${model.localRangeStart + 1}-${Math.min(model.localRangeStart + LOCAL_DIRECTORY_PREVIEW_LIMIT, model.matchingLocalEntries.length)} of ${model.matchingLocalEntries.length} shown`}
                    {' · '}
                    <strong>{selectedCount} selected</strong>
                  </Typography>
                  <DashboardViewPart045 />
                </Stack>);
}
