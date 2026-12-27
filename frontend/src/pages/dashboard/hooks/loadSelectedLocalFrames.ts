import { api } from '../../../lib/api';
import type { LocalDirectoryEntry } from '../types/localFiles';
import { MAX_LOCAL_SCAN_ITEMS, MAX_LOCAL_SELECTION_BYTES } from '../constants';

type Options = {
  entries: LocalDirectoryEntry[];
  queuedFiles: File[];
  pathByFile: WeakMap<File, string>;
  studyGroupByFile: WeakMap<File, string>;
  setMessage: (message: string) => void;
  normalizeUpload: (file: File) => Promise<File[]>;
};

export async function loadSelectedLocalFrames(state: Options): Promise<File[]> {
  const frames: File[] = [];
  let queuedBytes = state.queuedFiles.reduce((sum, file) => sum + file.size, 0);
  for (let index = 0; index < state.entries.length;) {
    const first = state.entries[index];
    const batch = [first];
    while (first.kind === 'image' && batch.length < 4
      && state.entries[index + batch.length]?.kind === 'image') {
      batch.push(state.entries[index + batch.length]);
    }
    state.setMessage(`Loading selected files ${index + 1}-${index + batch.length} of ${state.entries.length}…`);
    const loaded = await Promise.all(batch.map(async (entry) => {
      const { data } = await api.get<Blob>('/local-files/content', {
        params: { path: entry.path }, responseType: 'blob',
      });
      const source = new File([data], entry.name, { type: entry.media_type ?? 'application/octet-stream' });
      return { entry, normalized: await state.normalizeUpload(source) };
    }));
    for (const { entry, normalized } of loaded) {
      const addedBytes = normalized.reduce((total, frame) => total + frame.size, 0);
      if (state.queuedFiles.length + frames.length + normalized.length > MAX_LOCAL_SCAN_ITEMS) {
        throw new Error(`The scan queue can contain no more than ${MAX_LOCAL_SCAN_ITEMS} image frames. Add fewer videos or files.`);
      }
      if (queuedBytes + addedBytes > MAX_LOCAL_SELECTION_BYTES) {
        throw new Error('The scan queue is limited to 250 MB of image data. Add a smaller group.');
      }
      queuedBytes += addedBytes;
      normalized.forEach((frame) => {
        state.pathByFile.set(frame, entry.path);
        state.studyGroupByFile.set(frame, entry.kind === 'image'
          ? 'image-sequence' : `media-source:${entry.path}`);
        frames.push(frame);
      });
    }
    index += batch.length;
  }
  return frames;
}
