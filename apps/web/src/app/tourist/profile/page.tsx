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
    <div className="app-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Tourist profile
          </span>
          <h1>Profile</h1>
          <p>
            Manage the personal profile information associated
            with your Tourist Safety Platform account.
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
