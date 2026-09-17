import {
  Inject,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type {
  Server,
  Socket,
} from 'socket.io';
import type { Repository } from 'typeorm';
import { z } from 'zod';
import {
  UserRole,
  UserStatus,
} from '../accounts/account.enums';
import { AccountsService } from '../accounts/accounts.service';
import { AUTH_PROVIDER } from '../auth/auth.constants';
import type {
  AuthProvider,
} from '../auth/auth-provider';
import { Incident } from '../incidents/entities/incident.entity';
import type {
  IncidentSubscriptionResult,
  RealtimeIncidentInvalidation,
  RealtimeIncidentRecipients,
  RealtimePrincipal,
} from './realtime.types';

export const REALTIME_AUTHORIZATION_SESSION_MAX_MS =
  5 * 60 * 1000;

const incidentSubscriptionSchema = z
  .object({
    incidentId: z.string().uuid(),
  })
  .strict();

interface RealtimeSocketData {
  principal?: RealtimePrincipal;
  reauthenticationTimer?: ReturnType<typeof setTimeout>;
}

@WebSocketGateway()
export class RealtimeGateway
  implements
    OnGatewayInit<Server>,
    OnGatewayConnection<Socket>,
    OnGatewayDisconnect<Socket>
{
  private readonly logger =
    new Logger(RealtimeGateway.name);

  @WebSocketServer()
  private server!: Server;

  constructor(
    @Inject(AUTH_PROVIDER)
    private readonly authProvider:
      AuthProvider | null,
    private readonly accountsService:
      AccountsService,
    @InjectRepository(Incident)
    private readonly incidentRepository:
      Repository<Incident>,
  ) {}

  afterInit(server: Server): void {
    server.use((client, next) => {
      void this.authenticateSocket(client)
        .then(() => next())
        .catch(() => {
          next(
            new Error(
              'Realtime authentication failed.',
            ),
          );
        });
    });
  }

  async handleConnection(
    client: Socket,
  ): Promise<void> {
    const principal =
      this.requireCurrentPrincipal(client);

    if (!principal) {
      client.disconnect(true);
      return;
    }

    await client.join(
      this.userRoom(principal.userId),
    );

    if (this.isSocRole(principal.role)) {
      await client.join(this.socRoom());
    }

    this.scheduleReauthentication(
      client,
      principal.expiresAtEpochSeconds,
    );
  }

  handleDisconnect(client: Socket): void {
    const data =
      client.data as RealtimeSocketData;

    if (data.reauthenticationTimer) {
      clearTimeout(
        data.reauthenticationTimer,
      );
      delete data.reauthenticationTimer;
    }
  }

  @SubscribeMessage('incident:subscribe')
  async subscribeIncident(
    @ConnectedSocket()
    client: Socket,
    @MessageBody()
    body: unknown,
  ): Promise<IncidentSubscriptionResult> {
    const principal =
      this.requireCurrentPrincipal(client);

    if (!principal) {
      client.disconnect(true);

      return {
        ok: false,
        code: 'UNAUTHORIZED',
      };
    }

    const parsed =
      incidentSubscriptionSchema.safeParse(
        body,
      );

    if (!parsed.success) {
      return {
        ok: false,
        code: 'INVALID_PAYLOAD',
      };
    }

    const authorized =
      await this.canAccessIncident(
        principal,
        parsed.data.incidentId,
      );

    if (!authorized) {
      return {
        ok: false,
        code: 'FORBIDDEN',
      };
    }

    await client.join(
      this.incidentRoom(
        parsed.data.incidentId,
      ),
    );

    return {
      ok: true,
      incidentId:
        parsed.data.incidentId,
    };
  }

  @SubscribeMessage('incident:unsubscribe')
  async unsubscribeIncident(
    @ConnectedSocket()
    client: Socket,
    @MessageBody()
    body: unknown,
  ): Promise<IncidentSubscriptionResult> {
    const principal =
      this.requireCurrentPrincipal(client);

    if (!principal) {
      client.disconnect(true);

      return {
        ok: false,
        code: 'UNAUTHORIZED',
      };
    }

    const parsed =
      incidentSubscriptionSchema.safeParse(
        body,
      );

    if (!parsed.success) {
      return {
        ok: false,
        code: 'INVALID_PAYLOAD',
      };
    }

    await client.leave(
      this.incidentRoom(
        parsed.data.incidentId,
      ),
    );

    return {
      ok: true,
      incidentId:
        parsed.data.incidentId,
    };
  }

  publishIncidentInvalidation(
    event: RealtimeIncidentInvalidation,
    recipients: RealtimeIncidentRecipients,
    options: {
      includeIncidentRoom?: boolean;
    } = {},
  ): void {
    this.server
      .to(this.socRoom())
      .emit(
        'soc:incident-changed',
        event,
      );

    this.server
      .to(
        this.userRoom(
          recipients.touristUserId,
        ),
      )
      .emit(
        'user:incident-changed',
        event,
      );

    if (
      recipients.assignedResponderUserId
    ) {
      this.server
        .to(
          this.userRoom(
            recipients
              .assignedResponderUserId,
          ),
        )
        .emit(
          'user:incident-changed',
          event,
        );
    }

    if (
      recipients
        .previousAssignedResponderUserId &&
      recipients
        .previousAssignedResponderUserId !==
        recipients.assignedResponderUserId
    ) {
      this.server
        .to(
          this.userRoom(
            recipients
              .previousAssignedResponderUserId,
          ),
        )
        .emit(
          'user:incident-changed',
          event,
        );
    }

    if (
      options.includeIncidentRoom !==
      false
    ) {
      this.server
        .to(
          this.incidentRoom(
            event.incidentId,
          ),
        )
        .emit(
          'incident:changed',
          event,
        );
    }
  }

  private async authenticateSocket(
    client: Socket,
  ): Promise<void> {
    if (!this.authProvider) {
      throw new Error(
        'Authentication provider unavailable.',
      );
    }

    const accessToken =
      this.extractAccessToken(client);

    if (!accessToken) {
      throw new Error(
        'Access token is required.',
      );
    }

    const identity =
      await this.authProvider
        .verifyAccessToken(accessToken);

    const expiresAtEpochSeconds =
      identity.expiresAtEpochSeconds;

    if (
      !expiresAtEpochSeconds ||
      expiresAtEpochSeconds * 1000 <=
        Date.now()
    ) {
      throw new Error(
        'Realtime access token has no usable expiry.',
      );
    }

    const user =
      await this.accountsService
        .findApplicationUser(
          identity.authUserId,
        );

    if (
      !user ||
      user.status !== UserStatus.ACTIVE
    ) {
      throw new Error(
        'Application account is unavailable.',
      );
    }

    (
      client.data as RealtimeSocketData
    ).principal = {
      userId: user.id,
      role: user.role,
      expiresAtEpochSeconds,
    };
  }

  private extractAccessToken(
    client: Socket,
  ): string | null {
    const auth = client.handshake.auth;

    if (
      !auth ||
      typeof auth !== 'object'
    ) {
      return null;
    }

    const value =
      Reflect.get(
        auth,
        'accessToken',
      );

    if (
      typeof value !== 'string'
    ) {
      return null;
    }

    const normalized = value.trim();

    return normalized.length > 0
      ? normalized
      : null;
  }

  private requireCurrentPrincipal(
    client: Socket,
  ): RealtimePrincipal | null {
    const principal =
      (
        client.data as RealtimeSocketData
      ).principal;

    if (
      !principal ||
      principal.expiresAtEpochSeconds *
        1000 <=
        Date.now()
    ) {
      return null;
    }

    return principal;
  }

  private async canAccessIncident(
    principal: RealtimePrincipal,
    incidentId: string,
  ): Promise<boolean> {
    const incident =
      await this.incidentRepository
        .findOne({
          select: {
            id: true,
            touristUserId: true,
            assignedResponderUserId:
              true,
          },
          where: {
            id: incidentId,
          },
        });

    if (!incident) {
      return false;
    }

    if (
      this.isSocRole(principal.role)
    ) {
      return true;
    }

    if (
      principal.role ===
        UserRole.TOURIST &&
      incident.touristUserId ===
        principal.userId
    ) {
      return true;
    }

    return (
      principal.role ===
        UserRole.RESPONDER &&
      incident
        .assignedResponderUserId ===
        principal.userId
    );
  }

  private scheduleReauthentication(
    client: Socket,
    expiresAtEpochSeconds: number,
  ): void {
    const data =
      client.data as RealtimeSocketData;

    if (data.reauthenticationTimer) {
      clearTimeout(
        data.reauthenticationTimer,
      );
    }

    const nowMs = Date.now();

    const tokenExpiryMs =
      expiresAtEpochSeconds * 1000;

    const authorizationRefreshMs =
      Math.min(
        tokenExpiryMs,
        nowMs +
          REALTIME_AUTHORIZATION_SESSION_MAX_MS,
      );

    const reason =
      tokenExpiryMs <=
      authorizationRefreshMs
        ? 'ACCESS_TOKEN_EXPIRED'
        : 'AUTHORIZATION_REFRESH_REQUIRED';

    const delayMs = Math.max(
      0,
      authorizationRefreshMs - nowMs,
    );

    data.reauthenticationTimer =
      setTimeout(
        () => {
          if (!client.connected) {
            return;
          }

          /*
           * Reconnecting establishes a new authorization
           * session: the provider token is verified again
           * and the current application account status and
           * role are re-read from PostgreSQL.
           */
          client.emit(
            'realtime:reauthenticate',
            {
              reason,
            },
          );

          client.disconnect(true);
        },
        delayMs,
      );

    data.reauthenticationTimer
      .unref?.();
  }

  private isSocRole(
    role: UserRole,
  ): boolean {
    return (
      role === UserRole.SOC_OPERATOR ||
      role === UserRole.SOC_SUPERVISOR
    );
  }

  private userRoom(
    userId: string,
  ): string {
    return `user:${userId}`;
  }

  private incidentRoom(
    incidentId: string,
  ): string {
    return `incident:${incidentId}`;
  }

  private socRoom(): string {
    return 'soc';
  }
}
