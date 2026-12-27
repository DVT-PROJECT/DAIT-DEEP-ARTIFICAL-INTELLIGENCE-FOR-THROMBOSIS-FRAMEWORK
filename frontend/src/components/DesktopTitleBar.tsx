export function DesktopTitleBar() {
  if (!window.daitDesktop) return null
  return (
    <div className="desktop-titlebar">
      <span>DAIT</span>
      <div className="desktop-window-controls">
        <button type="button" aria-label="Minimize window" onClick={() => window.daitDesktop?.minimize()}>
          &#x2212;
        </button>
        <button type="button" aria-label="Maximize window" onClick={() => window.daitDesktop?.maximize()}>
          &#x25A1;
        </button>
        <button className="desktop-close-button" type="button" aria-label="Close window" onClick={() => window.daitDesktop?.close()}>
          &#x00D7;
        </button>
      </div>
    </div>
  )
}
