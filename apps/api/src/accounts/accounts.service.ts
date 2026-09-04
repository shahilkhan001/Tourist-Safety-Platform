import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  Repository,
} from 'typeorm';
import type { VerifiedAuthIdentity } from '../auth/auth-provider';
import {
  UserRole,
  UserStatus,
} from './account.enums';
import type {
  CreateEmergencyContactInput,
  UpdateEmergencyContactInput,
  UpdateTouristProfileInput,
} from './account-input.schemas';
import type { ApplicationUserPrincipal } from './application-user-request';
import { EmergencyContact } from './entities/emergency-contact.entity';
import { TouristProfile } from './entities/tourist-profile.entity';
import { User } from './entities/user.entity';

export interface AccountView {
  user: {
    id: string;
    email: string | null;
    role: UserRole;
    status: UserStatus;
  };
  profile: {
    fullName: string | null;
  } | null;
}

export interface TouristProfileView {
  fullName: string | null;
}

export interface EmergencyContactView {
  id: string;
  name: string;
  relationship: string | null;
  phoneNumber: string;
  email: string | null;
}

@Injectable()
export class AccountsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(TouristProfile)
    private readonly touristProfileRepository:
      Repository<TouristProfile>,
    @InjectRepository(EmergencyContact)
    private readonly emergencyContactRepository:
      Repository<EmergencyContact>,
  ) {}

  async bootstrapTourist(
    identity: VerifiedAuthIdentity,
  ): Promise<AccountView> {
    return this.dataSource.transaction(async (manager) => {
      await manager
        .createQueryBuilder()
        .insert()
        .into(User)
        .values({
          authUserId: identity.authUserId,
          role: UserRole.TOURIST,
          status: UserStatus.ACTIVE,
          deletedAt: null,
        })
        .orIgnore()
        .execute();

      const user = await manager.findOneBy(User, {
        authUserId: identity.authUserId,
      });

      if (!user) {
        throw new InternalServerErrorException(
          'Application account bootstrap failed.',
        );
      }

      this.assertTouristBootstrapAllowed(user);

      await manager
        .createQueryBuilder()
        .insert()
        .into(TouristProfile)
        .values({
          userId: user.id,
          fullName: null,
        })
        .orIgnore()
        .execute();

      const profile = await manager.findOneBy(
        TouristProfile,
        {
          userId: user.id,
        },
      );

      if (!profile) {
        throw new InternalServerErrorException(
          'Tourist profile bootstrap failed.',
        );
      }

      return this.toAccountView(
        user,
        profile,
        identity.email,
      );
    });
  }

  async findApplicationUser(
    authUserId: string,
  ): Promise<ApplicationUserPrincipal | null> {
    const user = await this.userRepository.findOneBy({
      authUserId,
    });

    if (!user) {
      return null;
    }

    return {
      id: user.id,
      authUserId: user.authUserId,
      role: user.role,
      status: user.status,
    };
  }

  async getAccountView(
    principal: ApplicationUserPrincipal,
    email: string | null,
  ): Promise<AccountView> {
    const profile =
      principal.role === UserRole.TOURIST
        ? await this.touristProfileRepository.findOneBy({
            userId: principal.id,
          })
        : null;

    return {
      user: {
        id: principal.id,
        email,
        role: principal.role,
        status: principal.status,
      },
      profile: profile
        ? {
            fullName: profile.fullName,
          }
        : null,
    };
  }

  async updateTouristProfile(
    touristUserId: string,
    input: UpdateTouristProfileInput,
  ): Promise<TouristProfileView> {
    const profile =
      await this.touristProfileRepository.findOneBy({
        userId: touristUserId,
      });

    if (!profile) {
      throw new NotFoundException(
        'Tourist profile was not found.',
      );
    }

    profile.fullName = input.fullName;

    const saved =
      await this.touristProfileRepository.save(profile);

    return {
      fullName: saved.fullName,
    };
  }

  async listEmergencyContacts(
    touristUserId: string,
  ): Promise<EmergencyContactView[]> {
    const contacts =
      await this.emergencyContactRepository.find({
        where: {
          touristUserId,
        },
        order: {
          createdAt: 'ASC',
          id: 'ASC',
        },
      });

    return contacts.map((contact) =>
      this.toEmergencyContactView(contact),
    );
  }

  async createEmergencyContact(
    touristUserId: string,
    input: CreateEmergencyContactInput,
  ): Promise<EmergencyContactView> {
    const contact =
      this.emergencyContactRepository.create({
        touristUserId,
        name: input.name,
        relationship:
          input.relationship ?? null,
        phoneNumber: input.phoneNumber,
        email: input.email ?? null,
      });

    const saved =
      await this.emergencyContactRepository.save(contact);

    return this.toEmergencyContactView(saved);
  }

  async updateEmergencyContact(
    touristUserId: string,
    contactId: string,
    input: UpdateEmergencyContactInput,
  ): Promise<EmergencyContactView> {
    const contact =
      await this.findOwnedEmergencyContact(
        touristUserId,
        contactId,
      );

    if (input.name !== undefined) {
      contact.name = input.name;
    }

    if (input.relationship !== undefined) {
      contact.relationship =
        input.relationship ?? null;
    }

    if (input.phoneNumber !== undefined) {
      contact.phoneNumber = input.phoneNumber;
    }

    if (input.email !== undefined) {
      contact.email = input.email ?? null;
    }

    const saved =
      await this.emergencyContactRepository.save(contact);

    return this.toEmergencyContactView(saved);
  }

  async deleteEmergencyContact(
    touristUserId: string,
    contactId: string,
  ): Promise<void> {
    const contact =
      await this.findOwnedEmergencyContact(
        touristUserId,
        contactId,
      );

    await this.emergencyContactRepository.remove(
      contact,
    );
  }

  private async findOwnedEmergencyContact(
    touristUserId: string,
    contactId: string,
  ): Promise<EmergencyContact> {
    const contact =
      await this.emergencyContactRepository.findOneBy({
        id: contactId,
        touristUserId,
      });

    if (!contact) {
      throw new NotFoundException(
        'Emergency contact was not found.',
      );
    }

    return contact;
  }

  private assertTouristBootstrapAllowed(
    user: User,
  ): void {
    if (user.role !== UserRole.TOURIST) {
      throw new ForbiddenException(
        'This account is not eligible for tourist bootstrap.',
      );
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException(
        'Application account is not active.',
      );
    }
  }

  private toAccountView(
    user: User,
    profile: TouristProfile,
    email: string | null,
  ): AccountView {
    return {
      user: {
        id: user.id,
        email,
        role: user.role,
        status: user.status,
      },
      profile: {
        fullName: profile.fullName,
      },
    };
  }

  private toEmergencyContactView(
    contact: EmergencyContact,
  ): EmergencyContactView {
    return {
      id: contact.id,
      name: contact.name,
      relationship: contact.relationship,
      phoneNumber: contact.phoneNumber,
      email: contact.email,
    };
  }
}
