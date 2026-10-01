import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';

export default function AndroidVerifiedEmailPage() {
  return (
    <AuthShell
      eyebrow="Email verification"
      title="Email verified"
      description="Your email address has been confirmed successfully."
      footer={
        <p>
          Using the website instead?{' '}
          <Link href="/auth/login">Go to web sign in</Link>
        </p>
      }
    >
      <div className="auth-state">
        <div
          className="auth-state__icon"
          aria-hidden="true"
        >
          ✓
        </div>

        <h2>Return to the Tourist Safety app</h2>

        <p>
          You can close this browser tab, return to the Android
          application, and sign in with the email address and
          password you created.
        </p>

        <p>
          Verification does not sign you into the Android
          application automatically.
        </p>
      </div>
    </AuthShell>
  );
}
