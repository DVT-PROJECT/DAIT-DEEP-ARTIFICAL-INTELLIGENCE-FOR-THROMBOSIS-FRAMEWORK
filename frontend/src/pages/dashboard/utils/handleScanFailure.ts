import { isAxiosError } from 'axios';

type Props = {
  error: unknown;
  persistentBatchQueue: boolean;
  pendingScanJobStorageKey: string;
  setError: (message: string) => void;
  clearActivePatient: () => void;
  showBackendFailure: (error: unknown, fallback: string) => boolean;
};

export function handleScanFailure(state: Props) {
  const { error: e } = state;
  const status = isAxiosError(e) ? e.response?.status : undefined;
  const detail = isAxiosError(e) ? e.response?.data?.detail : null;
  const hasResponse = isAxiosError(e) && Boolean(e.response);
  if (state.persistentBatchQueue && status && status < 500) {
    window.localStorage.removeItem(state.pendingScanJobStorageKey);
  }
  const message = typeof detail === 'string' ? detail : null;
  if (status === 413) state.setError(message ?? 'The selected image or DICOM file exceeds its upload size limit.');
  else if (status === 415) state.setError(message ?? 'The server could not read this image or single-frame DICOM file.');
  else if (status === 422) state.setError(message ?? 'The upload was incomplete. Reload the selected files and try again.');
  else if (status === 404 && /patient not found/i.test(message ?? '')) {
    state.clearActivePatient();
    state.setError('This patient record is no longer available. Choose or create a patient before scanning.');
  } else if (status !== undefined && status >= 500) {
    state.setError(message ?? 'The backend could not analyze this capture. Your frames are retained; check that the backend and prediction model are running, then retry.');
  } else if (!hasResponse) {
    state.setError('Could not reach the backend. Check that DAIT is running and connected, then retry the retained frames.');
  } else {
    state.setError(message ?? `The scan could not be completed (HTTP ${status ?? 'unknown'}). Your captured frames are retained; retry or check the backend.`);
  }
  if (!hasResponse || (status !== undefined && status >= 500)) {
    state.showBackendFailure(e, message ?? 'The backend could not analyze this capture. Your captured frames are retained.');
  }
}
