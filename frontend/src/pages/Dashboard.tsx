import type { AuthState } from '../lib/auth';
import type { ScannerCaptureSession } from '../lib/scannerCapture';
import { DashboardContext } from './dashboard/DashboardContext';
import { DashboardView } from './dashboard/components/view/DashboardView';
import { useDashboardController } from './dashboard/hooks/useDashboardController';
import '../styles/Dashboard.css';

export { ACTIVE_PATIENT_KEY, MAX_SCAN_FRAMES, PENDING_SCAN_JOB_KEY } from './dashboard/constants';

export function Dashboard({
  auth,
  onLogout,
  scannerSession,
  continuationStatus,
  onScannerSessionChange,
}: {
  auth: AuthState;
  onLogout: () => void;
  scannerSession: ScannerCaptureSession | null;
  continuationStatus: { active: boolean; detail: string; error: string | null };
  onScannerSessionChange: (session: ScannerCaptureSession | null) => void;
}) {
  const model = useDashboardController({
    auth, onLogout, scannerSession, continuationStatus, onScannerSessionChange,
  });
  return <DashboardContext.Provider value={model}><DashboardView /></DashboardContext.Provider>;
}
