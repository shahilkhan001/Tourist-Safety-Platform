'use client';

interface PasswordVisibilityButtonProps {
  visible: boolean;
  inputId: string;
  onToggle: () => void;
}

export function PasswordVisibilityButton({
  visible,
  inputId,
  onToggle,
}: PasswordVisibilityButtonProps) {
  const label = visible ? 'Hide password' : 'Show password';

  return (
    <button
      className="password-visibility-toggle"
      type="button"
      aria-label={label}
      aria-controls={inputId}
      aria-pressed={visible}
      title={label}
      onClick={onToggle}
    >
      {visible ? (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 4.25A10.7 10.7 0 0 1 12 4c5.5 0 9.5 5.5 10 8a13.2 13.2 0 0 1-3 4.65" />
          <path d="M6.6 6.6A14.3 14.3 0 0 0 2 12c.5 2.5 4.5 8 10 8a9.3 9.3 0 0 0 4.55-1.2" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 12s3.5-8 10-8 10 8 10 8-3.5 8-10 8S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.75" />
        </svg>
      )}
    </button>
  );
}
