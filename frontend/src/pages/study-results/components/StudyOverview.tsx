import { Accordion, AccordionDetails, AccordionSummary, Chip, Paper, Stack, Typography } from '@mui/material'
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded'
import { formatAppDateTime } from '../../../lib/dateTime'
import { PatientDetailsCard } from './PatientDetailsCard'
import { useStudyResultsContext } from '../StudyResultsContext'

export function StudyOverview() {
  const c = useStudyResultsContext()
  const study = c.study
  if (!study) return null
  return <Paper className="results-overview" sx={{ p: { xs: 2, md: 2.5 } }} elevation={0}>
    <Accordion expanded={c.overviewExpanded} onChange={(_, expanded) => c.setOverviewExpanded(expanded)}
      disableGutters elevation={0} sx={{ bgcolor: 'transparent', border: 0, boxShadow: 'none',
        '&:before': { display: 'none' }, '&.Mui-expanded': { m: 0 } }}>
      <AccordionSummary id="study-overview-header" aria-controls="study-overview-content"
        sx={{ p: 0, minHeight: 48, '&.Mui-expanded': { minHeight: 48 },
          '& .MuiAccordionSummary-content, & .MuiAccordionSummary-content.Mui-expanded': { my: 0 },
          '&:focus-visible': { outline: '2px solid #1672b8', outlineOffset: 2, borderRadius: 1 } }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ width: '100%' }}>
          <Stack spacing={0.25}>
            <Typography variant="overline" sx={{ color: '#334155', letterSpacing: 1.6 }}>STUDY SCREENING COMPLETE</Typography>
            <Typography variant="h5" sx={{ fontWeight: 900 }}>
              {study.patient_name ?? `Patient #${study.patient_number}`} <span className="muted-divider">/</span> Study #{study.study_number}
            </Typography>
          </Stack>
          <ExpandMoreRoundedIcon aria-hidden="true" sx={{
            transform: c.overviewExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 150ms ease',
          }} />
        </Stack>
      </AccordionSummary>
      <AccordionDetails id="study-overview-content" sx={{ px: 0, pb: 0 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="stretch">
          <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1.5} alignItems="center">
              <Typography variant="body2" color="text.secondary">Patient record #{study.patient_number}</Typography>
              <Typography variant="body2" color="text.secondary">Study started {formatAppDateTime(study.created_at)}</Typography>
              <Chip size="small" variant="outlined" label={`${study.images.length} image${study.images.length === 1 ? '' : 's'} analyzed · one study`} />
            </Stack>
          </Stack>
          <PatientDetailsCard />
        </Stack>
      </AccordionDetails>
    </Accordion>
  </Paper>
}
