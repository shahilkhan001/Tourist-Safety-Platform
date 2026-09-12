import Image from 'next/image';

const steps = [
  {
    number: '01',
    title: 'Move away from immediate danger',
    description:
      'Prioritize a safer location when you can do so without creating additional risk.',
  },
  {
    number: '02',
    title: 'Contact official emergency services',
    description:
      'Use the emergency channels provided by the authorities responsible for your current location.',
  },
  {
    number: '03',
    title: 'Share clear location details',
    description:
      'Explain where you are, what happened, who needs help, and any immediate hazards you can identify.',
  },
  {
    number: '04',
    title: 'Follow official instructions',
    description:
      'Continue following directions from emergency responders and local authorities.',
  },
];

export default function EmergencyPage() {
  return (
    <main id="main-content">
      <section className="page-hero page-hero--scenic">
        <div className="page-hero__media" aria-hidden="true">
          <Image
            src="/images/public/emergency-fog-road.webp"
            alt=""
            fill
            priority
            sizes="100vw"
          />
        </div>

        <div className="page-hero__shade" aria-hidden="true" />

        <div className="site-container page-hero__content">
          <div className="eyebrow eyebrow--scenic">
            Emergency guidance
          </div>

          <h1>
            In immediate danger, contact official emergency services.
          </h1>

          <p>
            Use the emergency channels appropriate to your location.
            Platform acknowledgements and incident updates reflect
            recorded workflow states and do not by themselves confirm
            that external help has arrived.
          </p>
        </div>
      </section>

      <section className="section section--white">
        <div className="site-container">
          <div className="emergency-alert">
            <strong>Important</strong>

            <p>
              The Tourist Safety Platform supports incident reporting
              and coordination, but it is not a police, medical, fire,
              rescue, or disaster-response authority.
            </p>
          </div>

          <div className="emergency-actions">
            {steps.map((step) => (
              <article
                className="emergency-action"
                key={step.number}
              >
                <div className="emergency-action__number">
                  {step.number}
                </div>

                <div>
                  <h2>{step.title}</h2>
                  <p>{step.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
