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
    <div className="app-page tourist-emergency-contacts-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Personal safety
          </span>
          <h1>Emergency contacts</h1>
          <p>
            Keep trusted contact details available in your Tourist
            workspace for emergencies. Adding a contact does not
            automatically call, message, or notify them.
          </p>
        </div>
      </header>

      <EmergencyContactsManager
        initialContacts={contacts}
      />
    </div>
  );
}
