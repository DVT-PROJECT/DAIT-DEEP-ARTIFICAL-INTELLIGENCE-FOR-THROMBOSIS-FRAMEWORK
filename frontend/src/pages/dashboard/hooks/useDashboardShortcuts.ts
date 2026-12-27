import { useEffect } from 'react';

export function useDashboardShortcuts(
  setTab: (tab: number) => void,
  analyze: () => void,
  scanTabActive: boolean,
  canAnalyze: boolean,
  folderPickerOpen: boolean,
) {
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (folderPickerOpen) return;
      const target = event.target;
      const isEditing = target instanceof HTMLElement
        && target.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]');
      if (isEditing) return;
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (key === 'x') {
        if (scanTabActive && canAnalyze) {
          event.preventDefault();
          analyze();
        }
        return;
      }
      const shortcutTab: Record<string, number> = { s: 0, r: 1, a: 2, h: 3 };
      if (!(key in shortcutTab)) return;
      event.preventDefault();
      setTab(shortcutTab[key]);
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [analyze, canAnalyze, folderPickerOpen, scanTabActive, setTab]);
}
