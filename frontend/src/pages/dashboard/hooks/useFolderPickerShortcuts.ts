import { useEffect } from 'react';
import { MAX_LOCAL_SELECTION_FILES } from '../constants';
import type { LocalDirectoryEntry } from '../types/localFiles';

type Props = {
  folderPickerOpen: boolean;
  matchingLocalFiles: LocalDirectoryEntry[];
  selectedLocalPaths: Set<string>;
  setSelectedLocalPaths: (paths: Set<string>) => void;
  setLocalBrowserMessage: (message: string) => void;
  addSelectedLocalFiles: () => Promise<boolean>;
  browseParentLocalPath: () => Promise<void>;
  browseChildLocalPath: () => Promise<void>;
  setFolderPickerOpen: (open: boolean) => void;
  folderPickerOpenStorageKey: string;
};

function isEditingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement
    && (target.isContentEditable
      || target.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select'));
}

export function useFolderPickerShortcuts(state: Props) {
  useEffect(() => {
    if (!state.folderPickerOpen) return;
    const onShortcut = (event: KeyboardEvent) => {
      if (event.repeat || isEditingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (event.ctrlKey && !event.altKey && !event.metaKey && key === 'a') {
        event.preventDefault();
        const preserved = [...state.selectedLocalPaths].slice(0, MAX_LOCAL_SELECTION_FILES);
        const selected = new Set(preserved);
        const unselected = state.matchingLocalFiles.filter((entry) => !selected.has(entry.path));
        const remaining = Math.max(0, MAX_LOCAL_SELECTION_FILES - selected.size);
        unselected.slice(0, remaining).forEach((entry) => selected.add(entry.path));
        state.setSelectedLocalPaths(selected);
        state.setLocalBrowserMessage(unselected.length > remaining
          ? `Selected the first ${MAX_LOCAL_SELECTION_FILES} supported files.`
          : '');
        return;
      }
      if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
        && (key === 'w' || key === 's')) {
        event.preventDefault();
        void (key === 'w' ? state.browseParentLocalPath() : state.browseChildLocalPath());
        return;
      }
      if (key !== 'f' || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      void state.addSelectedLocalFiles().then((added) => {
        if (!added) return;
        state.setFolderPickerOpen(false);
        window.localStorage.removeItem(state.folderPickerOpenStorageKey);
      });
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [state]);
}
