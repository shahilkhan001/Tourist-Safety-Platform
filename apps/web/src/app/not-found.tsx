import Link from 'next/link';

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="route-state-page"
    >
      <section
        className="route-state-card"
        aria-labelledby="not-found-title"
      >
        <span className="route-state-card__eyebrow">
          Page not found
        </span>

        <h1 id="not-found-title">
          We could not find that page
        </h1>

        <p>
          The address may be incorrect, or the page may have
          moved or not been implemented.
        </p>

        <div className="route-state-card__actions">
          <Link
            className="button button--primary"
            href="/"
          >
            Return home
          </Link>
        </div>
      </section>
    </main>
  );
}
