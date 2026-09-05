export default function TouristLoading() {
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
          <strong>Loading tourist workspace</strong>
          <p>
            Retrieving the authenticated application view.
          </p>
        </div>
      </div>
    </div>
  );
}
