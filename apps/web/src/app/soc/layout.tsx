import { redirect } from 'next/navigation';
import { SocShell } from '@/components/soc/soc-shell';
import { ApiRequestError } from '@/lib/api/client';
import { readServerApplicationAccount } from '@/lib/auth/server-account';

export default async function SocLayout({
  children,
}: LayoutProps<'/soc'>) {
  let resolvedAccount;

  try {
    resolvedAccount =
      await readServerApplicationAccount();
  } catch (error) {
    if (
      error instanceof ApiRequestError &&
      (error.status === 401 ||
        error.status === 403)
    ) {
      redirect('/auth/error');
    }

    throw error;
  }

  if (!resolvedAccount) {
    redirect('/auth/login');
  }

  const { account } = resolvedAccount;

  if (account.user.role === 'TOURIST') {
    redirect('/tourist');
  }

  if (
    account.user.role !== 'SOC_OPERATOR' &&
    account.user.role !== 'SOC_SUPERVISOR'
  ) {
    redirect('/auth/error');
  }

  if (account.user.status !== 'ACTIVE') {
    redirect('/auth/error');
  }

  return (
    <SocShell account={account}>
      {children}
    </SocShell>
  );
}
