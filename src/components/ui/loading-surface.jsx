export function LoadingSurface({ layout = "catalogue" }) {
  if (layout === "workspace" || layout === "editor")
    return (
      <div className="loading-surface settings-loading" role="status">
        <span className="sr-only">Loading workspace</span>
        <div aria-hidden="true">
          <div className="skeleton-heading" />
          <div className="skeleton-intro" />
          <div className="settings-loading-columns">
            {[0, 1].map((n) => (
              <div key={n} className="settings-loading-panel">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="settings-loading-row">
                    <i />
                    <span>
                      <i />
                      <i />
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  return (
    <div role="status" className={"loading-surface loading-" + layout}>
      <span className="sr-only">Loading {layout === "workspace" ? "workspace" : "page"}</span>
      <div aria-hidden="true">
        <div className="skeleton-heading" />
        <div className="skeleton-intro" />
        <div className="skeleton-grid">
          {[0, 1, 2, 3].map((n) => (
            <div className="skeleton-card" key={n}>
              <div />
              <i />
              <i />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
