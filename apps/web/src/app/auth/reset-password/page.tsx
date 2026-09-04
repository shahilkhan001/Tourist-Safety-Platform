import { AuthShell } from '@/components/auth/auth-shell';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';

export default function ResetPasswordPage() {
  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Choose a new password"
      description="This page requires a valid recovery session established from the password-reset email."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
