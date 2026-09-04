import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { PhotoCredit } from '@/components/public/photo-credit';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  compact?: boolean;
  imageSrc?: string;
}

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
  compact = false,
  imageSrc = '/images/public/auth-tsomgo.webp',
}: AuthShellProps) {
  return (
    <main
      id="main-content"
      className={
        compact
          ? 'auth-page auth-page--compact'
          : 'auth-page'
      }
    >
      <div
        id="auth-content"
        className="site-container auth-page__grid"
      >
        <aside className="auth-visual">
          <Image
            src={imageSrc}
            alt=""
            fill
            priority
            sizes="(max-width: 900px) 100vw, 42vw"
          />

          <div className="auth-visual__shade" aria-hidden="true" />

          <div className="auth-visual__copy">
            <div className="eyebrow eyebrow--scenic">
              Gangtok–Tsomgo pilot
            </div>

            <h2>
              Safety technology shaped around real journeys.
            </h2>

            <p>
              A shared platform being developed for tourists,
              location-aware safety information, and coordinated
              incident response.
            </p>

            <div className="auth-visual__security">
              Passwords are handled by the managed authentication
              provider. The application API never stores or receives
              your password.
            </div>
          </div>

          {imageSrc === '/images/public/auth-tsomgo.webp' ? (
            <PhotoCredit
              compact
              author="Rajani Gairshail"
              sourceUrl="https://commons.wikimedia.org/wiki/File:Tsomgo_Lake_(Changu_Lake),_East_Sikkim,3.jpg"
            />
          ) : null}
        </aside>

        <div className="auth-entry">
          <section className="auth-intro">
            <div className="eyebrow">{eyebrow}</div>

            <h1>{title}</h1>

            <p>{description}</p>
          </section>

          <section className="auth-card">
            {children}

            {footer ? (
              <div className="auth-card__footer">
                {footer}
              </div>
            ) : null}
          </section>

          <Link className="text-link auth-return" href="/">
            ← Return to public site
          </Link>
        </div>
      </div>
    </main>
  );
}
