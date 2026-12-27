import type { ScannerCaptureSession } from '../../../lib/scannerCapture';

type Props = {
  patient: Record<string, any>;
  files: Record<string, any>;
  scanner: Record<string, any>;
  storageKeys: { activePatient: string; pendingJob: string; folderPicker: string };
  onScannerSessionChange: (session: ScannerCaptureSession | null) => void;
};

export function useClearActivePatient({ patient, files, scanner, storageKeys, onScannerSessionChange }: Props) {
  return function clearActivePatient() {
    patient.setPatientId(null);
    patient.setPatientName('');
    patient.setPatientAge('');
    patient.setPatientSex('');
    patient.setHeightCm('');
    patient.setHeightUnit('ft');
    patient.setWeightKg('');
    patient.setWeightUnit('kg');
    patient.setDvtYear('');
    patient.setNotes('');
    patient.setPatientCreateAttempted(false);
    patient.setPatientValidationMessages([]);
    files.setFiles([]);
    files.setCompletedBatches([]);
    scanner.setWatchedFolder(null);
    scanner.pendingFolderFiles.current = [];
    scanner.observedFolderFiles.current.clear();
    scanner.seenFolderFiles.current.clear();
    scanner.processedFolderFiles.current.clear();
    scanner.setFolderPendingCount(0);
    files.setFolderPickerOpen(false);
    onScannerSessionChange(null);
    window.localStorage.removeItem(storageKeys.activePatient);
    window.localStorage.removeItem(storageKeys.pendingJob);
    window.localStorage.removeItem(storageKeys.folderPicker);
    window.localStorage.removeItem('dait.folderPickerOpen');
  };
}
