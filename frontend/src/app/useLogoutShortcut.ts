import { useEffect } from 'react';

export function useLogoutShortcut(enabled: boolean, logout: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const onShortcut = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.metaKey || event.altKey || event.shiftKey
        || event.key.toLowerCase() !== 'l' || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement
        && target.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      logout();
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [enabled, logout]);
}
