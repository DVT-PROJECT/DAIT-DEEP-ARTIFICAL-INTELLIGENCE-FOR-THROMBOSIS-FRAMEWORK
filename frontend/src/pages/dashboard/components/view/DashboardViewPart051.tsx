// @ts-nocheck
import { Alert, Box, Button, Checkbox, ClickAwayListener, Dialog, DialogContent, DialogTitle, IconButton, InputAdornment, Menu, MenuItem, MenuList, Paper, Popper, Stack, Snackbar, Tab, Tabs, Pagination, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, } from '@mui/material';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart051() {
    const model = useDashboardContext();
    return (<DialogContent sx={{ maxHeight: 'calc(100vh - 180px)', overflowY: 'auto' }}>
          <Typography>
            {model.missingReview?.message}
          </Typography>
          {model.missingReview && model.missingReview.missingStudies.length > 0 ? (<Box sx={{ mt: 1.5 }}>
              <Typography variant="body2" fontWeight={700}>
                {model.missingReview.missingStudies.length} stud{model.missingReview.missingStudies.length === 1 ? 'y requires' : 'ies require'} review.
                {' '}Open the first study to complete its result and prescription.
              </Typography>
              <Box component="ul" aria-label="Studies requiring review" sx={{
                maxHeight: '35vh',
                overflowY: 'auto',
                overscrollBehavior: 'contain',
                pl: 2.5,
                pr: 1,
                mb: 0,
                '& li': { overflowWrap: 'anywhere', mb: 0.5 },
            }}>
                {model.missingReview.missingStudies.map((study) => (<Typography component="li" key={study} variant="body2">
                    {study}
                  </Typography>))}
              </Box>
            </Box>) : null}
          <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 2 }}>
            <Button onClick={() => model.setMissingReview(null)}>Close</Button>
            <Button variant="contained" onClick={() => {
            if (!model.missingReview)
                return;
            const studyId = model.missingReview.studyId;
            model.setMissingReview(null);
            model.nav(`/study/${studyId}`);
        }}>
              Open first study for review
            </Button>
          </Stack>
        </DialogContent>);
}
