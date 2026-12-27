import type { StudyFilter } from '../types/records';
import type { ScannerCaptureSession } from '../../../lib/scannerCapture';
import { useDashboardBase } from './useDashboardBase';
import { useDashboardOperations } from './useDashboardOperations';

const STUDY_FILTER_OPTIONS: { value: StudyFilter; label: string }[] = [
  { value: 'all', label: 'All studies' },
  { value: 'in-progress', label: 'Analysis in progress' },
  { value: 'review-needed', label: 'Review needed' },
  { value: 'thrombus', label: 'Thrombus' },
  { value: 'non-thrombus', label: 'Non-thrombus' },
];

type Props = Parameters<typeof useDashboardBase>[0] & {
  onLogout: () => void;
  onScannerSessionChange: (session: ScannerCaptureSession | null) => void;
};

export function useDashboardController(props: Props) {
  const base = useDashboardBase(props);
  return {
    ...base,
    ...useDashboardOperations(base, props.onScannerSessionChange, props.onLogout),
    onScannerSessionChange: props.onScannerSessionChange,
    STUDY_FILTER_OPTIONS,
  };
}
