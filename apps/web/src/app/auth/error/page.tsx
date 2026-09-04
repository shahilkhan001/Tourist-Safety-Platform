import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';

export default function AuthErrorPage() {
  return (
    <AuthShell
      eyebrow="Authentication"
      title="We could not complete that authentication request"
      description="The link may be invalid, expired, already used, or the application account could not be initialized."
      footer={
        <p>
          Need to try again?{' '}
          <Link href="/auth/login">Return to sign in</Link>
        </p>
      }
    >
      <div
        className="form-message form-message--error"
        role="alert"
      >
        No authentication success has been assumed. Start the
        relevant sign-in, verification, or recovery flow again.
      </div>
    </AuthShell>
  );
}
