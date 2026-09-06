import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  AuthProviderError,
  AuthProviderErrorCode,
  type AuthProvider,
  type VerifiedAuthIdentity,
} from '../auth/auth-provider';
import { AUTH_PROVIDER } from '../auth/auth.constants';
import { hasRecentPasswordAuthentication } from '../auth/recent-password-auth';
import { AccountDeletionStatus, UserRole, UserStatus } from './account.enums';
import { AccountDeletionRequest } from './entities/account-deletion-request.entity';
import { TouristProfile } from './entities/tourist-profile.entity';
import { User } from './entities/user.entity';

const FAILURE_AUTH_ADMIN_NOT_CONFIGURED = 'AUTH_ADMIN_NOT_CONFIGURED';

const FAILURE_AUTH_DELETE = 'AUTH_DELETE_FAILED';

const FAILURE_APP_FINALIZATION = 'APP_FINALIZATION_FAILED';

const ACCOUNT_DELETION_PROCESSING_STALE_AFTER_MS = 5 * 60 * 1000;

interface DeletionAttempt {
  userId: string;
  authUserId: string;
  alreadyDeleted: boolean;
  providerDeletionAlreadyCompleted: boolean;
}

@Injectable()
export class AccountDeletionService {
  constructor(
    private readonly dataSource: DataSource,
    @Inject(AUTH_PROVIDER)
    private readonly authProvider: AuthProvider | null,
  ) {}

  async deleteTouristAccount(identity: VerifiedAuthIdentity): Promise<void> {
    const attempt = await this.beginDeletion(identity);

    if (attempt.alreadyDeleted) {
      return;
    }

    if (!attempt.providerDeletionAlreadyCompleted) {
      if (!this.authProvider) {
        await this.recordProviderFailure(
          attempt.userId,
          FAILURE_AUTH_ADMIN_NOT_CONFIGURED,
          true,
        );

        throw new ServiceUnavailableException(
          'Account deletion is temporarily unavailable.',
        );
      }

      try {
        await this.authProvider.deleteAuthUser(attempt.authUserId);
      } catch (error) {
        const adminNotConfigured =
          error instanceof AuthProviderError &&
          error.code === AuthProviderErrorCode.ADMIN_NOT_CONFIGURED;

        await this.recordProviderFailure(
          attempt.userId,
          adminNotConfigured
            ? FAILURE_AUTH_ADMIN_NOT_CONFIGURED
            : FAILURE_AUTH_DELETE,
          adminNotConfigured,
        );

        throw new ServiceUnavailableException(
          'Account deletion could not be completed.',
        );
      }
    }

    try {
      await this.finalizeDeletion(attempt.userId);
    } catch {
      await this.recordFinalizationFailure(attempt.userId);

      throw new ServiceUnavailableException(
        'Account deletion could not be finalized.',
      );
    }
  }

  private async beginDeletion(
    identity: VerifiedAuthIdentity,
  ): Promise<DeletionAttempt> {
    return this.dataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);

      const deletionRepository = manager.getRepository(AccountDeletionRequest);

      const user = await userRepository.findOne({
        where: {
          authUserId: identity.authUserId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!user) {
        throw new ForbiddenException('Application account is not provisioned.');
      }

      if (user.role !== UserRole.TOURIST) {
        throw new ForbiddenException(
          'Self-service account deletion is available only to tourist accounts.',
        );
      }

      if (user.status === UserStatus.DELETED) {
        return {
          userId: user.id,
          authUserId: user.authUserId,
          alreadyDeleted: true,
          providerDeletionAlreadyCompleted: true,
        };
      }

      if (
        user.status !== UserStatus.ACTIVE &&
        user.status !== UserStatus.DELETION_PENDING
      ) {
        throw new ForbiddenException(
          'Application account is not eligible for self-service deletion.',
        );
      }

      let deletionRequest = await deletionRepository.findOneBy({
        userId: user.id,
      });

      /*
       * A user must prove recent password authentication
       * when initiating deletion from ACTIVE.
       *
       * Once deletion is already pending, recovery may
       * continue with a valid provider token. Requiring a
       * new password sign-in at that point could make the
       * operation unrecoverable if provider deletion
       * already succeeded.
       */
      if (
        user.status === UserStatus.ACTIVE &&
        !hasRecentPasswordAuthentication(identity)
      ) {
        throw new ForbiddenException(
          'Recent password authentication is required.',
        );
      }

      /*
       * DELETION_PENDING is valid only when this service
       * previously persisted a deletion request. Never
       * manufacture recovery state for an unexplained
       * pending account.
       */
      if (user.status === UserStatus.DELETION_PENDING && !deletionRequest) {
        throw new ConflictException(
          'Account deletion state cannot be recovered safely.',
        );
      }

      const providerDeletionAlreadyCompleted =
        deletionRequest?.status === AccountDeletionStatus.FAILED &&
        deletionRequest.failureCode === FAILURE_APP_FINALIZATION;

      const processingRequestIsFresh =
        deletionRequest?.status === AccountDeletionStatus.PROCESSING &&
        Date.now() - deletionRequest.updatedAt.getTime() <
          ACCOUNT_DELETION_PROCESSING_STALE_AFTER_MS;

      if (
        user.status === UserStatus.DELETION_PENDING &&
        processingRequestIsFresh
      ) {
        throw new ConflictException('Account deletion is already processing.');
      }

      user.status = UserStatus.DELETION_PENDING;
      user.deletedAt = null;

      await userRepository.save(user);

      if (!deletionRequest) {
        deletionRequest = deletionRepository.create({
          userId: user.id,
          requestedAt: new Date(),
        });
      }

      deletionRequest.status = AccountDeletionStatus.PROCESSING;
      deletionRequest.completedAt = null;
      deletionRequest.failureCode = null;

      await deletionRepository.save(deletionRequest);

      return {
        userId: user.id,
        authUserId: user.authUserId,
        alreadyDeleted: false,
        providerDeletionAlreadyCompleted,
      };
    });
  }

  private async recordProviderFailure(
    userId: string,
    failureCode: string,
    restoreActive: boolean,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);

      const deletionRepository = manager.getRepository(AccountDeletionRequest);

      const user = await userRepository.findOne({
        where: {
          id: userId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!user) {
        return;
      }

      /*
       * A concurrent recovery may already have completed
       * deletion. Never downgrade a completed tombstone.
       */
      if (user.status === UserStatus.DELETED) {
        return;
      }

      if (restoreActive && user.status === UserStatus.DELETION_PENDING) {
        user.status = UserStatus.ACTIVE;
        user.deletedAt = null;

        await userRepository.save(user);
      }

      const deletionRequest = await deletionRepository.findOneBy({
        userId,
      });

      if (!deletionRequest) {
        return;
      }

      deletionRequest.status = AccountDeletionStatus.FAILED;
      deletionRequest.completedAt = null;
      deletionRequest.failureCode = failureCode;

      await deletionRepository.save(deletionRequest);
    });
  }

  private async finalizeDeletion(userId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);

      const deletionRepository = manager.getRepository(AccountDeletionRequest);

      const user = await userRepository.findOne({
        where: {
          id: userId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!user) {
        throw new Error('Application user disappeared during deletion.');
      }

      if (user.status === UserStatus.DELETED) {
        return;
      }

      if (user.status !== UserStatus.DELETION_PENDING) {
        throw new Error('Application user is not pending deletion.');
      }

      /*
       * Stage 6 location data is highly sensitive operational
       * data. Remove current location, geofence state, and
       * geofence-event history before finalizing the account
       * tombstone. Emergency contacts then cascade from the
       * TouristProfile deletion below.
       */
      await manager.query(
        `DELETE FROM geofence_events
         WHERE tourist_user_id = $1`,
        [userId],
      );

      await manager.query(
        `DELETE FROM tourist_zone_states
         WHERE tourist_user_id = $1`,
        [userId],
      );

      await manager.query(
        `DELETE FROM current_locations
         WHERE tourist_user_id = $1`,
        [userId],
      );

      await manager.delete(TouristProfile, {
        userId,
      });

      const now = new Date();

      user.status = UserStatus.DELETED;
      user.deletedAt = now;

      await userRepository.save(user);

      let deletionRequest = await deletionRepository.findOneBy({
        userId,
      });

      if (!deletionRequest) {
        deletionRequest = deletionRepository.create({
          userId,
          requestedAt: now,
        });
      }

      deletionRequest.status = AccountDeletionStatus.COMPLETED;
      deletionRequest.completedAt = now;
      deletionRequest.failureCode = null;

      await deletionRepository.save(deletionRequest);
    });
  }

  private async recordFinalizationFailure(userId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const deletionRepository = manager.getRepository(AccountDeletionRequest);

      const deletionRequest = await deletionRepository.findOneBy({
        userId,
      });

      if (
        !deletionRequest ||
        deletionRequest.status === AccountDeletionStatus.COMPLETED
      ) {
        return;
      }

      deletionRequest.status = AccountDeletionStatus.FAILED;
      deletionRequest.completedAt = null;
      deletionRequest.failureCode = FAILURE_APP_FINALIZATION;

      await deletionRepository.save(deletionRequest);
    });
  }
}
