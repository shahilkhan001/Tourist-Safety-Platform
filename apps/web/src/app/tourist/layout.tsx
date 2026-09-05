import { redirect } from 'next/navigation';
import { TouristShell } from '@/components/tourist/tourist-shell';
import { ApiRequestError } from '@/lib/api/client';
import { readServerApplicationAccount } from '@/lib/auth/server-account';

export default async function TouristLayout({
  children,
}: LayoutProps<'/tourist'>) {
  let resolvedAccount;

  try {
    resolvedAccount =
      await readServerApplicationAccount();
  } catch (error) {
    /*
     * A provider session may exist while the authoritative
     * application account is unavailable, inactive, or rejected.
     * Fail closed rather than rendering tourist content.
     */
    if (
      error instanceof ApiRequestError &&
      (error.status === 401 || error.status === 403)
    ) {
      redirect('/auth/error');
    }

    throw error;
  }

  if (!resolvedAccount) {
    redirect('/auth/login');
  }

  const { account } = resolvedAccount;

  if (account.user.status !== 'ACTIVE') {
    redirect('/auth/error');
  }

  if (
    account.user.role === 'SOC_OPERATOR' ||
    account.user.role === 'SOC_SUPERVISOR'
  ) {
    redirect('/soc');
  }

  if (account.user.role !== 'TOURIST') {
    redirect('/auth/error');
  }

  return (
    <TouristShell account={account}>
      {children}
    </TouristShell>
  );
}
