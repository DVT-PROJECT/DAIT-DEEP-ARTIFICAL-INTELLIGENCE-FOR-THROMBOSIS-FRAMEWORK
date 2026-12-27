import { Button, Dialog, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { useDashboardContext } from '../../../DashboardContext';

export function StudyDeletionDialog() {
  const model = useDashboardContext();
  const count = model.selectedStudyIds.length;
  return (
    <Dialog
      open={model.studyDeleteConfirmOpen}
      onClose={() => model.setStudyDeleteConfirmOpen(false)}
      fullWidth
      maxWidth="xs"
      aria-labelledby="study-delete-confirmation-title"
      aria-describedby="study-delete-confirmation-description"
    >
      <DialogTitle id="study-delete-confirmation-title">Confirm study deletion</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Typography id="study-delete-confirmation-description" fontWeight={700}>
            Delete {count} selected {count === 1 ? 'study' : 'studies'}?
          </Typography>
          <Typography color="text.secondary">
            This permanently deletes the selected studies, their images, feedback, and stored files.
            Patient records will remain. This action cannot be undone.
          </Typography>
          <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ pt: 1 }}>
            <Button onClick={() => model.setStudyDeleteConfirmOpen(false)}>Cancel</Button>
            <Button
              variant="contained"
              color="error"
              disabled={model.busy || count === 0}
              onClick={() => void model.confirmStudyDeletion()}
            >
              Delete permanently
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
