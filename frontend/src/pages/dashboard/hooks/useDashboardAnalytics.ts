import { useMemo, useState } from 'react';
import type {
  GenderStudyDistribution,
  AnalyticsPieSlice,
  Metrics,
  TimelinePoint,
} from '../types/analytics';

type AnalyticsRange = 'all' | 'year' | 'month' | 'date' | 'patient';
type AnalyticsFilter = { range: AnalyticsRange; year: string; month: string; date: string; patientId: number | '' };

export function useDashboardAnalytics(hasUserHistory: boolean) {
  const [, setMetrics] = useState<Metrics | null>(null);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [genderStudyDistribution, setGenderStudyDistribution] = useState<GenderStudyDistribution>({
    male_thrombus: 0, male_non_thrombus: 0, female_thrombus: 0,
    female_non_thrombus: 0, other_thrombus: 0, other_non_thrombus: 0,
  });
  const [lineChartOpen, setLineChartOpen] = useState(false);
  const [pieChartOpen, setPieChartOpen] = useState(false);
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('all');
  const [analyticsYear, setAnalyticsYear] = useState('');
  const [analyticsMonth, setAnalyticsMonth] = useState('');
  const [analyticsDate, setAnalyticsDate] = useState('');
  const [analyticsPatientId, setAnalyticsPatientId] = useState<number | ''>('');
  const [appliedAnalyticsFilter, setAppliedAnalyticsFilter] = useState<AnalyticsFilter>({
    range: 'all', year: '', month: '', date: '', patientId: '',
  });
  const userTimeline = useMemo(
    () => hasUserHistory ? timeline : [],
    [hasUserHistory, timeline],
  );
  const filteredUserTimeline = useMemo(() => {
    if (['all', 'patient'].includes(appliedAnalyticsFilter.range)) return userTimeline;
    if (appliedAnalyticsFilter.range === 'date') {
      return userTimeline.filter((point) => point.day === appliedAnalyticsFilter.date);
    }
    return userTimeline.filter((point) => {
      const year = point.day.slice(0, 4);
      const month = point.day.slice(5, 7);
      if (appliedAnalyticsFilter.range === 'year') return year === appliedAnalyticsFilter.year;
      return year === (appliedAnalyticsFilter.month.slice(0, 4) || appliedAnalyticsFilter.year)
        && month === appliedAnalyticsFilter.month.slice(5, 7);
    });
  }, [appliedAnalyticsFilter, userTimeline]);
  const studyDistributionData: AnalyticsPieSlice[] = [
    { name: 'Male · AI thrombus', value: genderStudyDistribution.male_thrombus, color: '#c83e4d' },
    { name: 'Male · AI non-thrombus', value: genderStudyDistribution.male_non_thrombus, color: '#2563eb' },
    { name: 'Female · AI thrombus', value: genderStudyDistribution.female_thrombus, color: '#7c3aed' },
    { name: 'Female · AI non-thrombus', value: genderStudyDistribution.female_non_thrombus, color: '#16a34a' },
    ...(genderStudyDistribution.other_thrombus + genderStudyDistribution.other_non_thrombus > 0
      ? [{ name: 'Other · AI thrombus', value: genderStudyDistribution.other_thrombus, color: '#d97706' },
        { name: 'Other · AI non-thrombus', value: genderStudyDistribution.other_non_thrombus, color: '#0f766e' }]
      : []),
  ];
  const totalAnalyzedStudies = studyDistributionData.reduce((total, entry) => total + entry.value, 0);
  const filteredTimelineStudyCount = filteredUserTimeline.reduce(
    (total, point) => total + point.ai_study_thrombus + point.ai_study_non_thrombus, 0,
  );
  const doctorPrescriptionCount = filteredUserTimeline.reduce(
    (total, point) => total + (point.prescription_remarks?.length ?? 0), 0,
  );
  const thumbUpCount = filteredUserTimeline.reduce((total, point) => total + (point.study_thrombus ?? 0), 0);
  const thumbDownCount = filteredUserTimeline.reduce((total, point) => total + (point.study_non_thrombus ?? 0), 0);
  const userActionDistributionData: AnalyticsPieSlice[] = [
    { name: 'Doctor prescriptions', value: doctorPrescriptionCount, color: '#7c3aed' },
    { name: 'Thumbs up', value: thumbUpCount, color: '#dc2626' },
    { name: 'Thumbs down', value: thumbDownCount, color: '#2563eb' },
  ];
  const totalUserActions = doctorPrescriptionCount + thumbUpCount + thumbDownCount;
  const analyticsDistributionData = [...studyDistributionData, ...userActionDistributionData];
  const totalAnalyticsPieItems = totalAnalyzedStudies + totalUserActions;
  const hasAnalyticsFilter = analyticsRange !== 'all' || appliedAnalyticsFilter.range !== 'all';
  return {
    setMetrics, timeline, setTimeline, genderStudyDistribution, setGenderStudyDistribution,
    lineChartOpen, setLineChartOpen, pieChartOpen, setPieChartOpen,
    analyticsRange, setAnalyticsRange, analyticsYear, setAnalyticsYear,
    analyticsMonth, setAnalyticsMonth, analyticsDate, setAnalyticsDate,
    analyticsPatientId, setAnalyticsPatientId, appliedAnalyticsFilter, setAppliedAnalyticsFilter,
    userTimeline, filteredUserTimeline, studyDistributionData, analyticsDistributionData,
    totalAnalyzedStudies, totalAnalyticsPieItems, filteredTimelineStudyCount, doctorPrescriptionCount,
    thumbUpCount, thumbDownCount, totalUserActions, hasAnalyticsFilter,
  };
}
