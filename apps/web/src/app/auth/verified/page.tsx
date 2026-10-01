import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';

export default function VerifiedEmailPage() {
  return (
    <AuthShell
      eyebrow="Email verification"
      title="Email verified"
      description="Your email address has been confirmed successfully."
      footer={
        <p>
          Ready to continue?{' '}
          <Link href="/auth/login">Sign in to your account</Link>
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

        <h2>Your account is ready for sign in</h2>

        <p>
          Email verification is complete. Sign in with the email
          address and password you created to continue to the
          Tourist workspace.
        </p>

        <p>
          Verification does not sign you in automatically.
        </p>
      </div>
    </AuthShell>
  );
}
