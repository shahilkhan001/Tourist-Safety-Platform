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
        <div>
          <div className="footer-brand">
            Tourist Safety Platform
          </div>

          <p className="footer-copy">
            An engineering and demonstration platform for safer
            tourist journeys, incident reporting, and coordinated
            response workflows.
          </p>
        </div>

        <nav
          className="footer-links"
          aria-label="Footer navigation"
        >
          <Link href="/safety">Safety guide</Link>
          <Link href="/emergency">
            Emergency guidance
          </Link>
        </nav>
      </div>

      <div className="site-container site-footer__legal">
        <p>
          This platform is not an official emergency service and
          does not replace local emergency authorities.
        </p>
      </div>
    </footer>
  );
}
