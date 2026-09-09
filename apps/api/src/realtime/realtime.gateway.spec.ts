import type { Socket } from 'socket.io';
import { UserRole } from '../accounts/account.enums';
import {
  REALTIME_AUTHORIZATION_SESSION_MAX_MS,
  RealtimeGateway,
} from './realtime.gateway';

describe('RealtimeGateway authorization session', () => {
  const now =
    new Date(
      '2026-09-08T12:00:00.000Z',
    );

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(now);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('forces authorization refresh before a long-lived access token expires',
    async () => {
      const gateway =
        createGateway();

      const client =
        createAuthenticatedClient(
          Math.floor(
            now.getTime() / 1000,
          ) + 3600,
        );

      await gateway
        .handleConnection(client);

      await jest
        .advanceTimersByTimeAsync(
          REALTIME_AUTHORIZATION_SESSION_MAX_MS -
            1,
        );

      expect(client.emit)
        .not.toHaveBeenCalled();

      await jest
        .advanceTimersByTimeAsync(
          1,
        );

      expect(client.emit)
        .toHaveBeenCalledWith(
          'realtime:reauthenticate',
          {
            reason:
              'AUTHORIZATION_REFRESH_REQUIRED',
          },
        );

      expect(client.disconnect)
        .toHaveBeenCalledWith(true);
    },
  );

  it('uses the earlier access-token expiry when it precedes the authorization refresh boundary',
    async () => {
      const gateway =
        createGateway();

      const client =
        createAuthenticatedClient(
          Math.floor(
            now.getTime() / 1000,
          ) + 30,
        );

      await gateway
        .handleConnection(client);

      await jest
        .advanceTimersByTimeAsync(
          30_000,
        );

      expect(client.emit)
        .toHaveBeenCalledWith(
          'realtime:reauthenticate',
          {
            reason:
              'ACCESS_TOKEN_EXPIRED',
          },
        );

      expect(client.disconnect)
        .toHaveBeenCalledWith(true);
    },
  );

  function createGateway():
    RealtimeGateway {
    return new RealtimeGateway(
      null,
      {} as never,
      {} as never,
    );
  }

  function createAuthenticatedClient(
    expiresAtEpochSeconds: number,
  ): Socket {
    return {
      connected: true,
      data: {
        principal: {
          userId:
            '95000000-0000-4000-8000-000000000001',
          role: UserRole.TOURIST,
          expiresAtEpochSeconds,
        },
      },
      join: jest.fn(
        async () => undefined,
      ),
      emit: jest.fn(),
      disconnect: jest.fn(),
    } as unknown as Socket;
  }
});
