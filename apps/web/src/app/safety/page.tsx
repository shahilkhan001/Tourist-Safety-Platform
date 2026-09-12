import Image from 'next/image';

const guidance = [
  {
    title: 'Before travelling',
    points: [
      'Check official local advisories, weather, and route conditions before departure.',
      'Share your itinerary and expected check-in plans with someone you trust when appropriate.',
      'Carry essential identification, medication, emergency contacts, and sufficient phone power.',
    ],
  },
  {
    title: 'While travelling',
    points: [
      'Follow official advisories, closures, and physical warning signs around you.',
      'Use platform safety information as one source of context, not as proof that an area is safe.',
      'Share your location only when needed and when you understand who can access it.',
    ],
  },
  {
    title: 'When conditions change',
    points: [
      'Move away from immediate hazards when you can do so safely and follow official instructions.',
      'Avoid restricted, unstable, or visibly hazardous routes and locations.',
      'Treat unavailable mapped data or digital coverage as unknown information, never as safety clearance.',
    ],
  },
];

export default function SafetyPage() {
  return (
    <main id="main-content">
      <section className="page-hero page-hero--scenic">
        <div className="page-hero__media" aria-hidden="true">
          <Image
            src="/images/public/safety-guide.webp"
            alt=""
            fill
            priority
            sizes="100vw"
          />
        </div>

        <div className="page-hero__shade" aria-hidden="true" />

        <div className="site-container page-hero__content">
          <div className="eyebrow eyebrow--scenic">
            Public safety guide
          </div>

          <h1>
            Travel information should support judgement,
            not replace it.
          </h1>

          <p>
            Use this guide alongside official local advisories,
            physical warning signs, and the platform&apos;s
            location-aware safety information.
          </p>
        </div>

      </section>

      <section className="section section--white">
        <div className="site-container guide-grid">
          {guidance.map((section) => (
            <article
              className="guide-card"
              key={section.title}
            >
              <h2>{section.title}</h2>

              <ul>
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
