'use client';

import Link from 'next/link';

interface AppErrorProps {
  error: Error & {
    digest?: string;
  };
  reset: () => void;
}

export default function AppError({
  reset,
}: AppErrorProps) {
  return (
    <main
      id="main-content"
      className="route-state-page"
    >
      <section
        className="route-state-card"
        aria-labelledby="route-error-title"
      >
        <span className="route-state-card__eyebrow">
          Something went wrong
        </span>

        <h1 id="route-error-title">
          This page could not be loaded
        </h1>

        <p>
          The requested application view is temporarily
          unavailable. No successful operation should be
          assumed from this error.
        </p>

        <div className="route-state-card__actions">
          <button
            className="button button--primary"
            type="button"
            onClick={reset}
          >
            Try again
          </button>

          <Link
            className="button button--secondary"
            href="/"
          >
            Return home
          </Link>
        </div>
      </section>
    </main>
  );
}
