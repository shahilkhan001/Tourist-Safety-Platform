import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ProfileForm } from '@/components/tourist/profile-form';
import { readServerApplicationAccount } from '@/lib/auth/server-account';

export const metadata: Metadata = {
  title: 'Profile',
};

export default async function TouristProfilePage() {
  const resolvedAccount =
    await readServerApplicationAccount();

  if (!resolvedAccount) {
    redirect('/auth/login');
  }

  const { account } = resolvedAccount;

  return (
    <div className="app-page tourist-profile-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Tourist profile
          </span>
          <h1>Your profile</h1>
          <p>
            Review your account identity and keep the personal
            information used across your Tourist workspace up to date.
          </p>
        </div>
      </header>

      <ProfileForm
        initialFullName={
          account.profile?.fullName ?? null
        }
        email={account.user.email}
      />
    </div>
  );
}
