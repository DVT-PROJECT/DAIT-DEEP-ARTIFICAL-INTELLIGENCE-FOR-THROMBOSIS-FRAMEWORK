import { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { ResponsiveContainer } from 'recharts';
import type { TimelineBrushRange, TimelinePoint } from '../../types/analytics';
import { ActivityLineChart } from './ActivityLineChart';

export function ResponsiveActivityChart({
  data,
  expanded = false,
  height,
}: {
  data: TimelinePoint[];
  expanded?: boolean;
  height: number | string;
}) {
  const [brushRange, setBrushRange] = useState<TimelineBrushRange>({
    startIndex: 0,
    endIndex: Math.max(data.length - 1, 0),
  });
  useEffect(() => {
    setBrushRange({ startIndex: 0, endIndex: Math.max(data.length - 1, 0) });
  }, [data]);
  const lastIndex = Math.max(data.length - 1, 0);
  const startIndex = Math.min(brushRange.startIndex, lastIndex);
  const endIndex = Math.max(startIndex, Math.min(brushRange.endIndex, lastIndex));
  const selectedPoints = data.slice(startIndex, endIndex + 1);
  const selectedStudyCount = selectedPoints.reduce(
    (total, point) => total + point.ai_study_thrombus + point.ai_study_non_thrombus,
    0,
  );
  const showBrush = data.length > 3;
  return (
    <Box sx={{ width: '100%', height, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, mb: 0.25 }}>
        {selectedStudyCount} {selectedStudyCount === 1 ? 'study' : 'studies'} across{' '}
        {selectedPoints.length} {selectedPoints.length === 1 ? 'day' : 'days'}
        {showBrush ? ' · Drag the slider to change the date range.' : ''}
      </Typography>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ActivityLineChart
            data={data}
            expanded={expanded}
            brushRange={{ startIndex, endIndex }}
            onBrushChange={setBrushRange}
            showBrush={showBrush}
          />
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}
