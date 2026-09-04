import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      imageSrc="/images/public/forgot-password.webp"
      eyebrow="Account recovery"
      title="Reset your password"
      description="Request a password-reset message for your registered email address."
      footer={
        <p>
          Remembered your password?{' '}
          <Link href="/auth/login">Return to sign in</Link>
        </p>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
