export default function SocLoading() {
  return (
    <div
      className="app-page"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="app-loading-state">
        <span
          className="app-loading-state__indicator"
          aria-hidden="true"
        />

        <div>
          <strong>Loading operations workspace</strong>
          <p>
            Retrieving the authorized Safety Operations Center
            view.
          </p>
        </div>
      </div>
    </div>
  );
}
