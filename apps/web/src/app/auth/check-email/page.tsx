import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';

export default function CheckEmailPage() {
  return (
    <AuthShell
      eyebrow="Email verification"
      title="Check your email"
      description="If registration was accepted, the authentication provider will send a confirmation message to the address you supplied."
      footer={
        <p>
          Already confirmed?{' '}
          <Link href="/auth/login">Sign in</Link>
        </p>
      }
    >
      <div className="auth-state">
        <div
          className="auth-state__icon"
          aria-hidden="true"
        >
          @
        </div>

        <h2>Confirmation is required</h2>

        <p>
          Open the confirmation link in the email before trying
          to sign in. Delivery can take a short time.
        </p>

        <p className="field-help">
          For this development project, the built-in Supabase
          email service has a low sending limit. Avoid repeatedly
          requesting confirmation messages.
        </p>
      </div>
    </AuthShell>
  );
}
