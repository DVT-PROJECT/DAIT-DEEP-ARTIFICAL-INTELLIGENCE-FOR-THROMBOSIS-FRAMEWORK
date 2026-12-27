import { saveAuth } from '../../../lib/auth';

export function useDashboardLogout(activePatientKey: string, folderPickerKey: string, onLogout: () => void) {
  return function logout() {
    window.localStorage.removeItem(activePatientKey);
    window.localStorage.removeItem(folderPickerKey);
    saveAuth(null);
    onLogout();
  };
}
