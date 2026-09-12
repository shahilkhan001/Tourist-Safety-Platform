import Image from 'next/image';
import Link from 'next/link';
import { PhotoCredit } from '@/components/public/photo-credit';

const capabilities = [
  {
    title: 'Location-aware safety',
    description:
      'Evaluate mapped risk information while clearly distinguishing supported coverage from unknown or unavailable data.',
  },
  {
    title: 'Structured incident response',
    description:
      'Keep SOS reports, operator actions, and status changes in one persistent and auditable incident record.',
  },
  {
    title: 'Privacy-conscious identity',
    description:
      'Support project-issued digital identity with minimal disclosure, off-chain personal data, and verifiable integrity.',
  },
];

const principles = [
  'Safety information distinguishes known risk from unavailable data.',
  'Emergency workflows never claim help has arrived before it is confirmed.',
  'AI may assist operators, but never controls critical emergency decisions.',
  'Sensitive location and identity data is collected only when necessary.',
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
              A connected safety platform for tourists and safety
              operations, combining location-aware risk information,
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
              Initial pilot planning focuses on the Gangtok–Tsomgo
              corridor in Sikkim, with the platform designed to extend
              to additional regions.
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
              One shared safety workflow connects the web, native
              Android, and safety-operations interfaces around the
              same incident and platform data.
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

      <section className="section section--soft home-tourist-section">
        <div className="site-container split-panel">
          <div>
            <div className="eyebrow">For tourists</div>
            <h2>
              Know what the platform can confirm and what remains
              unknown.
            </h2>
          </div>

          <div className="split-panel__content">
            <p>
              Location-aware safety checks distinguish mapped
              risk-zone information from areas where supported
              hazard data is unavailable.
            </p>

            <div className="truth-card">
              <span className="truth-card__label">
                Unsupported-area example
              </span>
              <strong>
                “No mapped risk-zone information is currently
                available for this area.”
              </strong>
              <p>
                Missing coverage is treated as unknown information,
                never as confirmation that an area is safe.
              </p>
            </div>

            <Link className="text-link" href="/safety">
              Read the safety guide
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
              In immediate danger, use official emergency services.
            </h2>
          </div>

          <div>
            <p>
              Use the emergency services appropriate to your
              location. The platform can record and coordinate
              incident information, but it does not replace police,
              medical, fire, rescue, or disaster-response authorities.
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
