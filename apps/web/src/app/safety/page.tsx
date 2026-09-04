import Image from 'next/image';

const guidance = [
  {
    title: 'Before travelling',
    points: [
      'Review reliable local travel and weather information.',
      'Share your itinerary with someone you trust when appropriate.',
      'Keep essential contact, medication, identification, and power needs in mind.',
    ],
  },
  {
    title: 'While travelling',
    points: [
      'Pay attention to official local advisories and physical warning signs.',
      'Do not rely on an application alone to determine whether an area is safe.',
      'Use location sharing only when you understand why it is needed and who can access it.',
    ],
  },
  {
    title: 'When conditions change',
    points: [
      'Leave an area when instructed by competent local authorities.',
      'Avoid entering restricted or visibly hazardous locations.',
      'Treat missing digital coverage as unknown information, not as a safety clearance.',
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
            Practical guidance for safer travel while the platform&apos;s
            location-aware and risk-zone capabilities are developed.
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
