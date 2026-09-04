interface PhotoCreditProps {
  author: string;
  sourceUrl: string;
  compact?: boolean;
}

export function PhotoCredit({
  author,
  sourceUrl,
  compact = false,
}: PhotoCreditProps) {
  return (
    <div
      className={
        compact
          ? 'photo-credit photo-credit--compact'
          : 'photo-credit'
      }
    >
      Photo:{' '}
      <a
        href={sourceUrl}
        target="_blank"
        rel="noreferrer"
      >
        {author}
      </a>
      {' · '}
      <a
        href="https://creativecommons.org/licenses/by-sa/4.0/"
        target="_blank"
        rel="noreferrer"
      >
        CC BY-SA 4.0
      </a>
      {' · modified for web'}
    </div>
  );
}
