import type { Metadata, Viewport } from 'next';
import { PublicFooter } from '@/components/public/public-footer';
import { PublicHeader } from '@/components/public/public-header';
import 'flag-icons/css/flag-icons.min.css';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Tourist Safety Platform',
    template: '%s | Tourist Safety Platform',
  },
  description:
    'A tourist safety monitoring and incident response platform focused on location-aware risk information, emergency reporting, and coordinated response.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f7faf9',
};

export default function RootLayout({
  children,
}: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>

        <div className="site-shell">
          <PublicHeader />

          <div className="site-content">{children}</div>

          <PublicFooter />
        </div>
      </body>
    </html>
  );
}
