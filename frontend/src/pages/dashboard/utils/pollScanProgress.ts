import { api } from '../../../lib/api';

type Props = {
  scanId: string;
  fileCount: number;
  isStopped: () => boolean;
  setProgress: (progress: number) => void;
  setDetail: (detail: string) => void;
};

export async function pollScanProgress(state: Props) {
  while (!state.isStopped()) {
    try {
      const { data } = await api.get<{
        status: 'validating' | 'analyzing' | 'complete' | 'failed';
        current_frame: number;
        completed_frames: number;
        total_frames: number;
        batch_number: number;
        total_batches: number;
        filename: string;
      }>(`/studies/predict-progress/${state.scanId}`, { timeout: 4_000 });
      const total = data.total_frames || state.fileCount;
      const completed = Math.min(data.completed_frames, total);
      state.setProgress(data.status === 'complete' ? 100 : 15 + Math.round((completed / total) * 80));
      if (data.status === 'validating') {
        state.setDetail(`Checking image ${data.current_frame} of ${total}: ${data.filename}`);
      } else if (data.status === 'analyzing') {
        state.setDetail(`Analyzing frames · ${completed} of ${total}: ${data.filename}`);
      } else if (data.status === 'complete') {
        state.setDetail(`All ${total} images analyzed. Saving results…`);
        return;
      } else {
        state.setDetail('The scan stopped. Your captured frames are kept for retry.');
        return;
      }
    } catch {
      state.setDetail('Waiting for backend scan progress…');
    }
    await new Promise((resolve) => window.setTimeout(resolve, 700));
  }
}
