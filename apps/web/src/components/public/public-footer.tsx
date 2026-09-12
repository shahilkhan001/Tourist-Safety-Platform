'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function PublicFooter() {
  const pathname = usePathname();

  /*
   * Authentication and future authenticated application areas
   * use focused/application-specific shells rather than the
   * public informational footer.
   */
  if (
    pathname.startsWith('/auth') ||
    pathname.startsWith('/tourist') ||
    pathname.startsWith('/soc')
  ) {
    return null;
  }

  return (
    <footer className="site-footer">
      <div className="site-container site-footer__grid">
        <div className="site-footer__brand-column">
          <Link
            className="footer-brand"
            href="/"
            aria-label="Tourist Safety Platform home"
          >
            <span
              className="footer-brand__mark"
              aria-hidden="true"
            >
              TS
            </span>

            <span className="footer-brand__copy">
              <strong>Tourist Safety</strong>
              <span>Monitoring & Incident Response</span>
            </span>
          </Link>

          <p className="footer-copy">
            Location-aware safety information, incident reporting,
            and coordinated response workflows in one connected
            platform.
          </p>
        </div>

        <div className="footer-nav-group">
          <div className="footer-nav-group__label">
            Explore
          </div>

          <nav
            className="footer-links"
            aria-label="Footer navigation"
          >
            <Link href="/">Home</Link>
            <Link href="/safety">Safety guide</Link>
            <Link href="/emergency">
              Emergency guidance
            </Link>
          </nav>
        </div>

        <div className="footer-nav-group">
          <div className="footer-nav-group__label">
            Account
          </div>

          <nav
            className="footer-links"
            aria-label="Footer account navigation"
          >
            <Link href="/auth/login">Sign in</Link>
            <Link href="/auth/register">
              Create account
            </Link>
          </nav>
        </div>
      </div>

      <div className="site-container site-footer__legal">
        <p>
          <strong>Safety notice:</strong>{' '}
          This platform is not an official emergency service and
          does not replace police, medical, fire, rescue, or local
          emergency authorities.
        </p>

        <span>Tourist Safety Platform</span>
      </div>
    </footer>
  );
}
