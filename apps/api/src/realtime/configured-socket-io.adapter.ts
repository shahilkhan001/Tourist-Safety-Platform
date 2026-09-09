import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';

export class ConfiguredSocketIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly webOrigin: string,
  ) {
    super(app);
  }

  override createIOServer(
    port: number,
    options?: ServerOptions,
  ): Server {
    /*
     * Nest 12 types createIOServer() with the complete
     * ServerOptions interface, while Socket.IO applies
     * defaults for omitted server options at runtime.
     * Keep this compatibility cast isolated at the adapter
     * boundary rather than weakening types elsewhere.
     */
    const socketOptions = {
      ...options,
      cors: {
        origin: this.webOrigin,
        methods: ['GET', 'POST'],
        credentials: false,
      },
    } as ServerOptions;

    return super.createIOServer(
      port,
      socketOptions,
    );
  }
}
