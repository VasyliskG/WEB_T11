import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { TrimPipe } from './common/pipes/trim.pipe';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';
import { DatabaseExceptionFilter } from './common/filters/database-exception.filter';
import { TimingInterceptor } from './common/interceptors/timing.interceptor';

export const SWAGGER_PATH = 'api/docs';

/**
 * Спільний конвеєр запиту (cookie, пайпи, фільтри, інтерсептори).
 * Використовується і в main.ts, і в E2E-тестах — тести перевіряють
 * той самий pipeline, що працює у production.
 */
export function configureApp(app: INestApplication): void {
  // Розбирає заголовок Cookie у req.cookies (потрібно для refresh token)
  app.use(cookieParser());

  app.useGlobalPipes(
    new TrimPipe(),
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(
    new DatabaseExceptionFilter(),
    new GlobalExceptionFilter(),
  );
  app.useGlobalInterceptors(new TimingInterceptor());
}

/**
 * OpenAPI 3.0: інтерактивна документація на /api/docs,
 * JSON-специфікація на /api/docs-json (YAML — /api/docs-yaml).
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Gadget Store API — Гаджети та електроніка')
    .setDescription(
      'Технічна документація REST API інтернет-магазину гаджетів (варіант 1). ' +
        'Для захищених маршрутів: POST /auth/login → скопіювати accessToken → ' +
        'кнопка «Authorize».',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Access token з POST /auth/login',
      },
      'access-token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    jsonDocumentUrl: `${SWAGGER_PATH}-json`,
    yamlDocumentUrl: `${SWAGGER_PATH}-yaml`,
    swaggerOptions: { persistAuthorization: true },
    customSiteTitle: 'Gadget Store API Docs',
  });
}
