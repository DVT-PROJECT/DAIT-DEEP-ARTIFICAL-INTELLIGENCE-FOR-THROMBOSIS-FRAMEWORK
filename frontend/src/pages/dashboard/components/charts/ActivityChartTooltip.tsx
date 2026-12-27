import { Box, Typography } from '@mui/material';
import type { TimelinePoint } from '../../types/analytics';

export function ActivityChartTooltip({
  active,
  label,
  data,
}: {
  active?: boolean;
  label?: string | number;
  data: TimelinePoint[];
}) {
  if (!active) return null;
  const point = data.find((entry) => entry.day === String(label));
  if (!point) return null;
  const studies = point.ai_study_thrombus + point.ai_study_non_thrombus;
  const prescriptions = point.prescription_remarks ?? [];
  return (
    <Box
      sx={{
        width: 'max-content',
        maxWidth: 'calc(100vw - 32px)',
        p: 0.75,
        color: '#1d2a33',
        backgroundColor: '#ffffff',
        border: '1px solid #d7e1e8',
        borderRadius: 1,
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.12)',
      }}
    >
      <Typography variant="caption" sx={{ display: 'block', color: '#52616b' }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ color: '#1d2a33', fontWeight: 700, whiteSpace: 'nowrap' }}>
        {studies} studies · {point.ai_study_thrombus} AI thrombus · {point.ai_study_non_thrombus} AI non-thrombus
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', color: '#52616b' }}>
        Saved study feedback: {point.study_thrombus ?? 0} Thrombus (thumbs up) · {point.study_non_thrombus ?? 0} Non-thrombus (thumbs down)
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: '#52616b', fontWeight: 700 }}>
        Doctor prescriptions ({prescriptions.length})
      </Typography>
      {prescriptions.length ? prescriptions.map((remark, index) => (
        <Typography
          key={`${index}-${remark}`}
          variant="caption"
          sx={{ display: 'block', maxWidth: 'min(420px, calc(100vw - 48px))', color: '#1d2a33', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
        >
          {remark}
        </Typography>
      )) : (
        <Typography variant="caption" sx={{ display: 'block', color: '#52616b' }}>
          None recorded
        </Typography>
      )}
    </Box>
  );
}
