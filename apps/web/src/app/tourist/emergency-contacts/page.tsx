import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  EmergencyContactsManager,
  type EmergencyContactView,
} from '@/components/tourist/emergency-contacts-manager';
import { apiRequest } from '@/lib/api/client';
import { readServerApplicationAccount } from '@/lib/auth/server-account';

export const metadata: Metadata = {
  title: 'Emergency contacts',
};

export default async function EmergencyContactsPage() {
  const resolvedAccount =
    await readServerApplicationAccount();

  if (!resolvedAccount) {
    redirect('/auth/login');
  }

  const contacts =
    await apiRequest<EmergencyContactView[]>(
      '/api/v1/me/emergency-contacts',
      {
        accessToken: resolvedAccount.accessToken,
      },
    );

  return (
    <div className="app-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Personal safety
          </span>
          <h1>Emergency contacts</h1>
          <p>
            Manage trusted contact information associated with
            your tourist account. These records are stored for
            platform use but are not contacted automatically by
            adding them here.
          </p>
        </div>
      </header>

      <EmergencyContactsManager
        initialContacts={contacts}
      />
    </div>
  );
}
