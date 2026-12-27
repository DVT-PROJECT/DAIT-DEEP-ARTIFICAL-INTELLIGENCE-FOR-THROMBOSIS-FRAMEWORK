import { Line } from 'recharts';

type ActivityDotPosition = {
  cx?: number;
  cy?: number;
};

function activityDot(color: string, radius: number, horizontalOffset: number) {
  return ({ cx, cy }: ActivityDotPosition) => (
    typeof cx === 'number' && typeof cy === 'number' ? (
      <circle
        cx={cx + horizontalOffset}
        cy={cy}
        r={radius}
        fill={color}
        stroke="#ffffff"
        strokeWidth={2}
      />
    ) : <g />
  );
}

const series = [
  { key: 'studies', name: 'Total studies', color: '#2563eb', expandedRadius: 7, radius: 6, pointOffset: 0 },
  { key: 'ai_study_thrombus', name: 'AI thrombus studies', color: '#c83e4d', expandedRadius: 6, radius: 5, pointOffset: 0 },
  { key: 'ai_study_non_thrombus', name: 'AI non-thrombus studies', color: '#16a34a', expandedRadius: 6, radius: 5, pointOffset: 0 },
  { key: 'doctor_prescriptions', name: 'Doctor prescriptions', color: '#7c3aed', expandedRadius: 6, radius: 5, pointOffset: 0 },
  { key: 'thumb_up', name: 'Thumbs up', color: '#dc2626', expandedRadius: 6, radius: 5, pointOffset: -7 },
  { key: 'thumb_down', name: 'Thumbs down', color: '#0f766e', expandedRadius: 6, radius: 5, pointOffset: 7 },
];

export function activityChartSeries(expanded: boolean) {
  return series.map((item) => (
    <Line
      key={item.key}
      type="linear"
      dataKey={item.key}
      name={item.name}
      stroke={item.color}
      strokeWidth={3}
      dot={activityDot(item.color, expanded ? item.expandedRadius : item.radius, item.pointOffset)}
      activeDot={activityDot(item.color, 8, item.pointOffset)}
      isAnimationActive={false}
    />
  ));
}
