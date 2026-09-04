import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { RegisterForm } from '@/components/auth/register-form';

export default function RegisterPage() {
  return (
    <AuthShell
      compact
      imageSrc="/images/public/signup.webp"
      eyebrow="Tourist registration"
      title="Create your tourist account"
      description="Register with an email address you can verify. Privileged operations roles are provisioned separately and are never available through public registration."
      footer={
        <p>
          Already registered?{' '}
          <Link href="/auth/login">Sign in</Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
