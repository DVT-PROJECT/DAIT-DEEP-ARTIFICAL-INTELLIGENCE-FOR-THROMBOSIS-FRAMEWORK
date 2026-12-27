import { isAxiosError } from 'axios';

export function localFolderErrorMessage(error: unknown) {
  if (isAxiosError<{ detail?: string }>(error) && typeof error.response?.data?.detail === 'string') {
    return error.response.data.detail;
  }
  return error instanceof Error ? error.message : 'Could not monitor this folder.';
}
