import { isAxiosError } from 'axios';

export async function handlePatientExportError(error: unknown, state: Record<string, any>) {
  let responseData: unknown = isAxiosError(error) ? error.response?.data : undefined;
  if (responseData instanceof Blob) {
    try { responseData = JSON.parse(await responseData.text()) as unknown; }
    catch { responseData = undefined; }
  }
  const detail = responseData && typeof responseData === 'object' && 'detail' in responseData
    ? responseData.detail : undefined;
  if (state.showBackendFailure(error, typeof detail === 'string' ? detail : 'Failed to download patient records.')) return;
  if (detail && typeof detail === 'object' && 'missing_studies' in detail
    && Array.isArray(detail.missing_studies) && 'study_id' in detail && typeof detail.study_id === 'number'
    && 'message' in detail && typeof detail.message === 'string') {
    state.setMissingReview({
      message: detail.message,
      missingStudies: detail.missing_studies.filter((entry: unknown): entry is string => typeof entry === 'string'),
      studyId: detail.study_id,
    });
    return;
  }
  const message = typeof detail === 'string' ? detail
    : detail && typeof detail === 'object' && 'message' in detail && typeof detail.message === 'string'
      ? detail.message : detail !== undefined ? JSON.stringify(detail) : null;
  if (isAxiosError(error) && !error.response) state.setError(`Could not connect to the backend: ${error.message}`);
  else if (isAxiosError(error) && error.response) state.setError(message ?? `Patient export failed (HTTP ${error.response.status}).`);
  else state.setError(message ?? (error instanceof Error ? error.message : 'Failed to download patient records.'));
}
