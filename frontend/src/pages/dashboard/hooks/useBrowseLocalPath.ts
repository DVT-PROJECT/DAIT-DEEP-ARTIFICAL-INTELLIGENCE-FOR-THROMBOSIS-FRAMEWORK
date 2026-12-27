import { useRef } from 'react';
import { isAxiosError } from 'axios';
import { api } from '../../../lib/api';
import type { LocalDirectoryListing } from '../types/localFiles';

type Props = {
  localPath: string;
  localDirectory: LocalDirectoryListing | null;
  activeFolderPathStorageKey: string;
  setLocalPath: (path: string) => void;
  setLocalPathRequiredError: (required: boolean) => void;
  setLocalBrowserBusy: (busy: boolean) => void;
  setLocalBrowserMessage: (message: string) => void;
  setLocalDirectory: (listing: LocalDirectoryListing | null) => void;
  setLocalFileSearch: (search: string) => void;
  setLocalRangeFilter: (filter: number | null) => void;
  setLocalRangeStart: (start: number) => void;
  setSelectedLocalPaths: (paths: Set<string>) => void;
};

export function useBrowseLocalPath(state: Props) {
  const lastChildByParent = useRef(new Map<string, string>());
  async function browseLocalPath(pathToBrowse = state.localPath) {
    const requestedPath = pathToBrowse.trim();
    if (!requestedPath) {
      state.setLocalPathRequiredError(true);
      return;
    }
    state.setLocalPathRequiredError(false);
    state.setLocalBrowserBusy(true);
    state.setLocalBrowserMessage('');
    try {
      const { data } = await api.get<LocalDirectoryListing>('/local-files/browse', {
        params: { path: requestedPath },
      });
      if (!data || typeof data.path !== 'string' || !Array.isArray(data.entries)) {
        throw new Error('The running backend returned an unexpected folder listing. Restart it with backend/start_backend.sh from this workspace, then try again.');
      }
      if (data.parent) lastChildByParent.current.set(data.parent, data.path);
      state.setLocalDirectory(data);
      state.setLocalPath(data.path);
      window.localStorage.setItem(state.activeFolderPathStorageKey, data.path);
      state.setLocalFileSearch('');
      state.setLocalRangeFilter(null);
      state.setLocalRangeStart(0);
      state.setSelectedLocalPaths(new Set());
      const supportedCount = data.total_files
        ?? data.entries.filter((entry) => !['directory', 'unsupported'].includes(entry.kind)).length;
      const unsupportedCount = data.unsupported_files ?? 0;
      const listingSummary = data.truncated
        ? `Showing the first ${data.entries.length} folder entries.`
        : `${supportedCount} supported files found.`;
      state.setLocalBrowserMessage(unsupportedCount > 0
        ? `${listingSummary} ${unsupportedCount} unsupported file${unsupportedCount === 1 ? '' : 's'} shown in red and cannot be selected.`
        : listingSummary);
    } catch (error: unknown) {
      const detail = isAxiosError(error) ? error.response?.data?.detail : null;
      state.setLocalBrowserMessage(typeof detail === 'string' ? detail
        : error instanceof Error ? error.message : 'Could not browse this folder.');
      state.setLocalPathRequiredError(true);
      state.setLocalDirectory(null);
    } finally {
      state.setLocalBrowserBusy(false);
    }
  }
  async function browseParentPath() {
    if (state.localDirectory?.parent) await browseLocalPath(state.localDirectory.parent);
  }
  async function browseChildPath() {
    const currentPath = state.localDirectory?.path;
    const childPath = currentPath ? lastChildByParent.current.get(currentPath) : undefined;
    if (childPath) await browseLocalPath(childPath);
  }
  return { browseLocalPath, browseParentPath, browseChildPath };
}
