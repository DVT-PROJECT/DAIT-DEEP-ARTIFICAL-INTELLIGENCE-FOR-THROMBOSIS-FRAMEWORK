import { Brush, CartesianGrid, Legend, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import type { TimelineBrushRange, TimelinePoint } from '../../types/analytics';
import { ActivityChartTooltip } from './ActivityChartTooltip';
import { activityChartSeries } from './activityChartSeries';

export function ActivityLineChart({
  data,
  expanded = false,
  brushRange,
  onBrushChange,
  showBrush,
}: {
  data: TimelinePoint[];
  expanded?: boolean;
  brushRange: TimelineBrushRange;
  onBrushChange: (range: TimelineBrushRange) => void;
  showBrush: boolean;
}) {
  const chartData = data.map((point) => ({
    ...point,
    studies: point.ai_study_thrombus + point.ai_study_non_thrombus,
    doctor_prescriptions: point.prescription_remarks?.length ?? 0,
    thumb_up: point.study_thrombus ?? 0,
    thumb_down: point.study_non_thrombus ?? 0,
  }));
  return (
    <LineChart data={chartData} margin={{ top: 14, right: 18, bottom: showBrush ? 12 : 24, left: 10 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="#d9dfe3" vertical={false} />
      <XAxis
        dataKey="day"
        stroke="#111827"
        tick={{ fill: '#111827', fontSize: 11, fontWeight: 600 }}
        tickLine={false}
        tickFormatter={(day: string) => day.slice(5).replace('-', '/')}
        interval="preserveStartEnd"
        padding={{ left: 18, right: 18 }}
        minTickGap={expanded ? 16 : 24}
      />
      <YAxis
        stroke="#111827"
        tick={{ fill: '#111827', fontSize: 12, fontWeight: 600 }}
        allowDecimals={false}
        domain={[0, (maximum: number) => Math.max(maximum, 1)]}
        width={64}
        label={{ value: 'Daily activity count', angle: -90, position: 'insideLeft', fill: '#111827', fontSize: 12, fontWeight: 700, style: { textAnchor: 'middle' } }}
      />
      <Tooltip cursor={false} content={<ActivityChartTooltip data={data} />} />
      <Legend
        verticalAlign="bottom"
        height={expanded ? 52 : 44}
        wrapperStyle={{ color: '#1d2a33', fontSize: expanded ? 13 : 11, paddingTop: 4 }}
      />
      {activityChartSeries(expanded)}
      {showBrush ? (
        <Brush
          dataKey="day"
          height={24}
          travellerWidth={10}
          startIndex={brushRange.startIndex}
          endIndex={brushRange.endIndex}
          stroke="#2563eb"
          fill="#eff6ff"
          tickFormatter={(day: string) => day.slice(5).replace('-', '/')}
          onChange={(range) => {
            if (typeof range?.startIndex === 'number' && typeof range.endIndex === 'number') {
              onBrushChange({ startIndex: range.startIndex, endIndex: range.endIndex });
            }
          }}
        />
      ) : null}
    </LineChart>
  )
}
