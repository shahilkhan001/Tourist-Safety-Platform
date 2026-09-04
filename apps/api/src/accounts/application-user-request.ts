import type { ProviderAuthenticatedRequest } from '../auth/authenticated-request';
import type {
  UserRole,
  UserStatus,
} from './account.enums';

export interface ApplicationUserPrincipal {
  id: string;
  authUserId: string;
  role: UserRole;
  status: UserStatus;
}

export interface ApplicationUserRequest
  extends ProviderAuthenticatedRequest {
  appUser?: ApplicationUserPrincipal;
}
