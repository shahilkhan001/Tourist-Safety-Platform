import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Secure access"
      title="Sign in to your account"
      description="Access your Tourist Safety Platform account using your verified email and password."
      footer={
        <p>
          New to the platform?{' '}
          <Link href="/auth/register">
            Create a tourist account
          </Link>
        </p>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
