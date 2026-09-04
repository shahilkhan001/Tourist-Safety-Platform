import { SetMetadata } from '@nestjs/common';
import type { UserRole } from './account.enums';

export const REQUIRED_APPLICATION_ROLES =
  'required-application-roles';

export function RequireRoles(
  ...roles: UserRole[]
): ReturnType<typeof SetMetadata> {
  return SetMetadata(
    REQUIRED_APPLICATION_ROLES,
    roles,
  );
}
