import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from '@nestjs/common';
import { join } from 'node:path';
import { AppModule } from './app.module';
import { configureApp, setupSwagger, SWAGGER_PATH } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // public/client.html -> http://localhost:3000/client.html (той самий origin,
  // що й REST/SSE/Socket.IO). Статика віддається до гардів Nest.
  app.useStaticAssets(join(__dirname, '..', 'public'));

  // REST і SSE для сторінки, відкритої з іншого origin (напр. Live Server)
  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? 'http://localhost:5500')
      .split(',')
      .map((origin) => origin.trim()),
  });

  configureApp(app);
  setupSwagger(app);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  Logger.log(
    `Swagger UI: http://localhost:${port}/${SWAGGER_PATH}`,
    'Bootstrap',
  );
}
void bootstrap();
