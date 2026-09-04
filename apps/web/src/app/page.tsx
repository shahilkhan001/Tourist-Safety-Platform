import Image from 'next/image';
import Link from 'next/link';
import { PhotoCredit } from '@/components/public/photo-credit';

const capabilities = [
  {
    title: 'Location-aware safety',
    description:
      'Designed to evaluate mapped coverage and risk-zone information without treating missing data as proof that an area is safe.',
  },
  {
    title: 'Structured incident response',
    description:
      'Incidents and SOS requests are designed around persistent records, auditable status changes, and truthful acknowledgement states.',
  },
  {
    title: 'Privacy-conscious identity',
    description:
      'Project-issued digital identity is designed around minimal disclosure, off-chain personal data, and verifiable integrity.',
  },
];

const principles = [
  'Safety information must distinguish known risk from unavailable data.',
  'Emergency workflows must never claim help has arrived before it has.',
  'AI may assist operators, but does not control critical emergency decisions.',
  'Sensitive location and identity data should be collected only when needed.',
];

export default function Home() {
  return (
    <main id="main-content">
      <section className="hero">
        <div className="hero__media" aria-hidden="true">
          <Image
            src="/images/public/home-road.webp"
            alt=""
            fill
            priority
            sizes="100vw"
          />
        </div>

        <div className="hero__shade" aria-hidden="true" />

        <div
          id="home-hero"
          className="site-container hero__grid"
        >
          <div className="hero__content">
            <div className="eyebrow eyebrow--scenic">
              Tourist safety infrastructure
            </div>

            <h1>
              Clearer safety information.
              <span> Faster incident visibility.</span>
            </h1>

            <p className="hero__lead">
              A modern platform being built to connect tourists and
              safety operations through location-aware risk information,
              structured incident reporting, and accountable response
              workflows.
            </p>

            <div className="hero__actions">
              <Link
                className="button button--hero-primary"
                href="/safety"
              >
                Explore the safety guide
              </Link>

              <Link
                className="button button--hero-secondary"
                href="/emergency"
              >
                Emergency guidance
              </Link>
            </div>

            <p className="hero__note">
              Pilot planning currently focuses on Gangtok and the
              Gangtok–Tsomgo tourist corridor in Sikkim, while the
              architecture remains extensible to other regions.
            </p>
          </div>

          <aside
            className="hero-panel"
            aria-label="Platform safety principles"
          >
            <div className="hero-panel__header">
              <span className="status-dot" aria-hidden="true" />
              <span>Safety-first design</span>
            </div>

            <h2>Built around truthful system states</h2>

            <div className="principle-list">
              {principles.map((principle, index) => (
                <div className="principle" key={principle}>
                  <span
                    className="principle__number"
                    aria-hidden="true"
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <p>{principle}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>

        <PhotoCredit
          author="Jailohana"
          sourceUrl="https://commons.wikimedia.org/wiki/File:Gangtok_to_Nathu_La_pass.jpg"
        />
      </section>

      <section className="section section--white">
        <div className="site-container">
          <div className="section-heading">
            <div>
              <div className="eyebrow">Platform direction</div>
              <h2>One connected safety workflow</h2>
            </div>

            <p>
              The platform is being developed as a shared system
              for the web, native Android, and safety-operations
              interfaces rather than as disconnected demos.
            </p>
          </div>

          <div className="feature-grid">
            {capabilities.map((capability, index) => (
              <article
                className="feature-card"
                key={capability.title}
              >
                <div className="feature-card__index">
                  0{index + 1}
                </div>
                <h3>{capability.title}</h3>
                <p>{capability.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--soft">
        <div className="site-container split-panel">
          <div>
            <div className="eyebrow">For tourists</div>
            <h2>
              Understand what the platform knows — and what it does
              not.
            </h2>
          </div>

          <div className="split-panel__content">
            <p>
              Future location-aware features will distinguish mapped
              coverage, nearby risk zones, active warnings, and areas
              where no supported hazard dataset is available.
            </p>

            <div className="truth-card">
              <span className="truth-card__label">
                Example unsupported-area state
              </span>
              <strong>
                “No mapped risk-zone information is currently
                available for this area.”
              </strong>
              <p>
                Missing mapped data will never be presented as
                confirmation that an area is safe.
              </p>
            </div>

            <Link className="text-link" href="/safety">
              Read the public safety guidance
              <span aria-hidden="true"> →</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section section--dark">
        <div className="site-container emergency-callout">
          <div>
            <div className="eyebrow eyebrow--light">
              Emergency awareness
            </div>
            <h2>
              In immediate danger, use official emergency channels.
            </h2>
          </div>

          <div>
            <p>
              This engineering platform does not replace police,
              medical, fire, disaster-response, or other official
              emergency services.
            </p>

            <Link
              className="button button--light"
              href="/emergency"
            >
              View emergency guidance
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
