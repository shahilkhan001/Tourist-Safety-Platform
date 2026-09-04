import {
  apiRequest,
  ApiRequestError,
} from '@/lib/api/client';

export type ApplicationRole =
  | 'TOURIST'
  | 'SOC_OPERATOR'
  | 'SOC_SUPERVISOR'
  | 'RESPONDER';

export type ApplicationStatus =
  | 'ACTIVE'
  | 'DISABLED'
  | 'DELETION_PENDING'
  | 'DELETED';

export interface AccountView {
  user: {
    id: string;
    email: string | null;
    role: ApplicationRole;
    status: ApplicationStatus;
  };
  profile: {
    fullName: string | null;
  } | null;
}

export async function resolveSignedInAccount(
  accessToken: string,
): Promise<AccountView> {
  try {
    return await apiRequest<AccountView>(
      '/api/v1/auth/bootstrap',
      {
        method: 'POST',
        accessToken,
      },
    );
  } catch (error) {
    /*
     * Public bootstrap deliberately refuses privileged users.
     * If bootstrap is forbidden, ask the authoritative backend
     * whether this is an already-provisioned active account.
     */
    if (
      error instanceof ApiRequestError &&
      error.status === 403
    ) {
      return apiRequest<AccountView>(
        '/api/v1/me',
        {
          accessToken,
        },
      );
    }

    throw error;
  }
}

export function destinationForAccount(
  account: AccountView,
): string | null {
  if (account.user.role === 'TOURIST') {
    return '/tourist';
  }

  if (
    account.user.role === 'SOC_OPERATOR' ||
    account.user.role === 'SOC_SUPERVISOR'
  ) {
    return '/soc';
  }

  return null;
}
