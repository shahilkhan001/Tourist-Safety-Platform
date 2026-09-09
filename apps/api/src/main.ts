import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfiguredSocketIoAdapter } from './realtime/configured-socket-io.adapter';
import { configureApplication } from './configure-app';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const port = configService.getOrThrow<number>('PORT');
  const webOrigin = configService.getOrThrow<string>('WEB_ORIGIN');

  app.useWebSocketAdapter(
    new ConfiguredSocketIoAdapter(
      app,
      webOrigin,
    ),
  );

  configureApplication(app);

  await app.listen(port);
}

void bootstrap();
