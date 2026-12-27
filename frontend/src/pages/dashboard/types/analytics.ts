export type Metrics = {
  total_predictions: number;
  thrombus: number;
  non_thrombus: number;
  thumb_up: number;
  thumb_down: number;
  ai_study_thrombus: number;
  ai_study_non_thrombus: number;
  study_thrombus: number;
  study_non_thrombus: number;
  precision_from_feedback: number | null;
};

export type TimelinePoint = {
  day: string;
  total: number;
  thrombus: number;
  non_thrombus: number;
  thumb_up?: number;
  thumb_down?: number;
  ai_study_thrombus: number;
  ai_study_non_thrombus: number;
  study_thrombus?: number;
  study_non_thrombus?: number;
  prescription_remarks?: string[];
  precision?: number | null;
};

export type TimelineBrushRange = { startIndex: number; endIndex: number };
export type GenderStudyDistribution = {
  male_thrombus: number;
  male_non_thrombus: number;
  female_thrombus: number;
  female_non_thrombus: number;
  other_thrombus: number;
  other_non_thrombus: number;
};
export type AnalyticsPieSlice = { name: string; value: number; color: string };
export type AnalyticsOut = {
  metrics: Metrics;
  timeline: TimelinePoint[];
  gender_study_distribution: GenderStudyDistribution;
};
