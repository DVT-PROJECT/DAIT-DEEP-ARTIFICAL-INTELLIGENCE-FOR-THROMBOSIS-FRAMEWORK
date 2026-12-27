import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer } from 'recharts';
import type { AnalyticsPieSlice } from '../../types/analytics';

export function DistributionPieChart({
  data, total, height, expanded = false, itemLabel = 'study', pluralItemLabel = 'studies',
}: {
  data: AnalyticsPieSlice[];
  total: number;
  height: number | string;
  expanded?: boolean;
  itemLabel?: string;
  pluralItemLabel?: string;
}) {
  const [hoveredSlice, setHoveredSlice] = useState<AnalyticsPieSlice | null>(null);
  const hoveredPercentage = hoveredSlice && total > 0
    ? Math.round((hoveredSlice.value / total) * 100)
    : 0;
  return (
    <Box sx={{ width: '100%', height, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <Box
        role="status"
        aria-live="polite"
        sx={{
          minHeight: expanded ? 40 : 34,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          px: 1,
          border: '1px solid #d7e1e8',
          borderRadius: 1,
          backgroundColor: '#ffffff',
          flexShrink: 0,
        }}
      >
        <Typography variant={expanded ? 'body2' : 'caption'} sx={{ color: '#111827', textAlign: 'center' }}>
          {hoveredSlice
            ? `${hoveredSlice.name}: ${hoveredSlice.value} ${hoveredSlice.value === 1 ? itemLabel : pluralItemLabel} (${hoveredPercentage}% of total)`
            : 'Hover over a sector to see its count.'}
        </Typography>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="32%"
              outerRadius="78%"
              paddingAngle={2}
              stroke="#ffffff"
              strokeWidth={2}
              onMouseEnter={(_, index) => setHoveredSlice(data[index] ?? null)}
              onMouseLeave={() => setHoveredSlice(null)}
              label={({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
                if (!percent || percent < 0.06 || midAngle == null) return null;
                const radius = innerRadius + (outerRadius - innerRadius) / 2;
                const angle = (-midAngle * Math.PI) / 180;
                return (
                  <text
                    x={cx + radius * Math.cos(angle)}
                    y={cy + radius * Math.sin(angle)}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#111827"
                    stroke="#ffffff"
                    strokeWidth={3}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    fontSize={expanded ? 15 : 13}
                    fontWeight={800}
                  >
                    {`${Math.round(percent * 100)}%`}
                  </text>
                );
              }}
              labelLine={false}
            >
              {data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
            </Pie>
            <Legend
              formatter={(value) => {
                const slice = data.find((entry) => entry.name === value);
                return `${value}: ${slice?.value ?? 0}`;
              }}
              wrapperStyle={{
                color: '#1d2a33',
                fontSize: expanded ? 13 : 11,
                paddingTop: 8,
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}
