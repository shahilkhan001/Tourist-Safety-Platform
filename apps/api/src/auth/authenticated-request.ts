import type { Request } from 'express';
import type { VerifiedAuthIdentity } from './auth-provider';

export interface ProviderAuthenticatedRequest extends Request {
  authIdentity?: VerifiedAuthIdentity;
}
