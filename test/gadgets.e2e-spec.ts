import { INestApplication, Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import type { App } from 'supertest/types';
import { In, Like, Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp, setupSwagger } from '../src/app.setup';
import { MailService } from '../src/notifications/mail.service';
import { UserEntity } from '../src/users/entities/user.entity';
import { Role } from '../src/users/enums/role.enum';
import { GadgetEntity } from '../src/gadgets/entities/gadget.entity';
import { FeatureEntity } from '../src/features/entities/feature.entity';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Наскрізні тести: реальний AppModule + PostgreSQL з docker compose.
 * Конвеєр (TrimPipe → ValidationPipe → JwtAuthGuard → RolesGuard →
 * контролер → фільтри) той самий, що й у main.ts — через configureApp().
 * Тестові користувачі й гаджети видаляються в afterAll.
 */
describe('GadgetsController (e2e)', () => {
  let app: INestApplication<App>;
  let users: Repository<UserEntity>;
  let gadgets: Repository<GadgetEntity>;
  let features: Repository<FeatureEntity>;

  const runId = Date.now();
  const password = 'E2ePassword123';
  const adminEmail = `e2e-admin-${runId}@example.com`;
  const customerEmail = `e2e-customer-${runId}@example.com`;
  const createdGadgetIds: string[] = [];
  let adminToken: string;
  let customerToken: string;

  const validGadget = {
    title: `E2E Смартфон ${runId}`,
    price: 19999.99,
    cpu: 'Dimensity 9300',
    ramGb: 12,
    stock: 5,
    features: ['5G', `E2E-фіча-${runId}`],
  };

  const login = async (email: string): Promise<string> => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    return (res.body as { accessToken: string }).accessToken;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // SMTP не потрібен для каталогу — ізолюємо зовнішній сервіс
      .overrideProvider(MailService)
      .useValue({
        onModuleInit: jest.fn(),
        sendNotificationEmail: jest.fn().mockResolvedValue('mock-message-id'),
      })
      .compile();

    app = moduleFixture.createNestApplication({ logger: ['error'] });
    configureApp(app);
    setupSwagger(app);
    await app.init();
    Logger.overrideLogger(['error']);

    users = moduleFixture.get(getRepositoryToken(UserEntity));
    gadgets = moduleFixture.get(getRepositoryToken(GadgetEntity));
    features = moduleFixture.get(getRepositoryToken(FeatureEntity));

    // ADMIN неможливо отримати через публічну реєстрацію — створюємо напряму
    await users.save(
      users.create({
        email: adminEmail,
        passwordHash: await bcrypt.hash(password, 4),
        role: Role.ADMIN,
      }),
    );
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: customerEmail, password })
      .expect(201);

    adminToken = await login(adminEmail);
    customerToken = await login(customerEmail);
  });

  afterAll(async () => {
    if (createdGadgetIds.length) {
      await gadgets.delete({ id: In(createdGadgetIds) });
    }
    await features.delete({ name: Like(`E2E-фіча-${runId}`) });
    await users.delete({ email: In([adminEmail, customerEmail]) });
    await app.close();
  });

  // -------------------------------------------------------------------------
  describe('POST /gadgets — створення', () => {
    it('/gadgets (POST) - створення сутності з валідними даними [201 Created]', async () => {
      const res = await request(app.getHttpServer())
        .post('/gadgets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validGadget)
        .expect(201);

      const body = res.body as GadgetEntity;
      createdGadgetIds.push(body.id);

      expect(body.id).toMatch(UUID_RE);
      expect(body).toMatchObject({
        title: validGadget.title,
        price: validGadget.price,
        cpu: validGadget.cpu,
        ramGb: 12,
        stock: 5,
        isAvailable: true,
        brandId: null,
        warranty: null,
        deletedAt: null,
      });
      expect(body.slug).toMatch(/^e2e-smartfon-\d+$/);
      expect(body.features.map((f) => f.name).sort()).toEqual(
        [...validGadget.features].sort(),
      );
      expect(new Date(body.createdAt).toString()).not.toBe('Invalid Date');
    });

    it('/gadgets/:id (GET) - створений гаджет збережено в БД', async () => {
      const [id] = createdGadgetIds;

      const res = await request(app.getHttpServer())
        .get(`/gadgets/${id}`)
        .expect(200);

      expect(res.body).toMatchObject({ id, title: validGadget.title });
      // перевірка безпосередньо в БД — дані дійсно збережено
      const row = await gadgets.findOneBy({ id });
      expect(row?.price).toBe(validGadget.price);
    });

    it('пробіли навколо рядків обрізаються TrimPipe до валідації', async () => {
      const res = await request(app.getHttpServer())
        .post('/gadgets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: `   E2E Навушники ${runId}   `, price: 2500 })
        .expect(201);
      createdGadgetIds.push((res.body as GadgetEntity).id);

      expect((res.body as GadgetEntity).title).toBe(`E2E Навушники ${runId}`);
    });
  });

  // -------------------------------------------------------------------------
  describe('POST /gadgets — валідація (граничні випадки варіанта 1)', () => {
    const expectValidationError = async (
      payload: object,
      expectedMessage: string,
    ) => {
      const res = await request(app.getHttpServer())
        .post('/gadgets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(400);

      const body = res.body as { statusCode: number; message: string[] };
      expect(body.statusCode).toBe(400);
      expect(Array.isArray(body.message)).toBe(true);
      expect(body.message).toContain(expectedMessage);
    };

    it('/gadgets (POST) - відхилення некоректних даних [400 Bad Request]', async () => {
      const res = await request(app.getHttpServer())
        .post('/gadgets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ title: '', price: -10, ramGb: 0 })
        .expect(400);

      const body = res.body as {
        success: boolean;
        error: string;
        path: string;
        message: string[];
      };
      expect(body).toMatchObject({
        success: false,
        error: 'Bad Request',
        path: '/gadgets',
      });
      expect(body.message).toEqual(
        expect.arrayContaining([
          "title є обов'язковим",
          'price must be a positive number',
          'ramGb must not be less than 1',
        ]),
      );
    });

    it("від'ємна ціна → 400", () =>
      expectValidationError(
        { ...validGadget, price: -1 },
        'price must be a positive number',
      ));

    it('нульова ціна → 400', () =>
      expectValidationError(
        { ...validGadget, price: 0 },
        'price must be a positive number',
      ));

    it('ціна як рядок → 400', () =>
      expectValidationError(
        { ...validGadget, price: '1000' },
        'price має бути числом',
      ));

    it('RAM = 0 ГБ → 400', () =>
      expectValidationError(
        { ...validGadget, ramGb: 0 },
        'ramGb must not be less than 1',
      ));

    it("від'ємний обсяг RAM → 400", () =>
      expectValidationError(
        { ...validGadget, ramGb: -8 },
        'ramGb must not be less than 1',
      ));

    it('нереалістичний обсяг RAM (2048 ГБ) → 400', () =>
      expectValidationError(
        { ...validGadget, ramGb: 2048 },
        'ramGb must not be greater than 1024',
      ));

    it('дробовий обсяг RAM (7.5 ГБ) → 400', () =>
      expectValidationError(
        { ...validGadget, ramGb: 7.5 },
        'ramGb має бути цілим числом',
      ));

    it('назва з самих пробілів → 400', () =>
      expectValidationError(
        { ...validGadget, title: '     ' },
        "title є обов'язковим",
      ));

    it('невідоме поле (forbidNonWhitelisted) → 400', () =>
      expectValidationError(
        { ...validGadget, discount: 50 },
        'property discount should not exist',
      ));

    it('некоректні дані не потрапляють у БД', async () => {
      const count = await gadgets.countBy({ title: validGadget.title });
      expect(count).toBe(1); // лише перший валідний POST
    });
  });

  // -------------------------------------------------------------------------
  describe('захист маршрутів (JWT + RBAC)', () => {
    it('/gadgets (POST) - заборона доступу без токена [401 Unauthorized]', async () => {
      const res = await request(app.getHttpServer())
        .post('/gadgets')
        .send(validGadget)
        .expect(401);

      expect(res.body).toMatchObject({ success: false, statusCode: 401 });
    });

    it('/gadgets/:id (DELETE) - видалення без токена [401 Unauthorized]', () =>
      request(app.getHttpServer())
        .delete(`/gadgets/${createdGadgetIds[0]}`)
        .expect(401));

    it('/gadgets (POST) - невалідний токен [401 Unauthorized]', () =>
      request(app.getHttpServer())
        .post('/gadgets')
        .set('Authorization', 'Bearer not-a-real-jwt')
        .send(validGadget)
        .expect(401));

    it('/gadgets (POST) - роль CUSTOMER [403 Forbidden]', async () => {
      const res = await request(app.getHttpServer())
        .post('/gadgets')
        .set('Authorization', `Bearer ${customerToken}`)
        .send(validGadget)
        .expect(403);

      expect((res.body as { message: string }).message).toBe(
        'Недостатньо прав для виконання операції',
      );
    });

    it('/gadgets (GET) - каталог публічний [200 OK]', async () => {
      const res = await request(app.getHttpServer())
        .get('/gadgets')
        .query({ search: `E2E Смартфон ${runId}` })
        .expect(200);

      expect(res.headers['x-request-id']).toMatch(UUID_RE);
      expect(res.body).toMatchObject({
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
    });
  });

  // -------------------------------------------------------------------------
  describe('пошук і видалення', () => {
    it('/gadgets/:id (GET) - неіснуючий UUID [404 Not Found]', () =>
      request(app.getHttpServer())
        .get('/gadgets/00000000-0000-4000-8000-000000000000')
        .expect(404));

    it('/gadgets/:id (GET) - id не UUID [400 Bad Request]', () =>
      request(app.getHttpServer()).get('/gadgets/not-a-uuid').expect(400));

    it("/gadgets/:id (DELETE) - адмін м'яко видаляє гаджет [204], після чого GET → 404", async () => {
      const id = createdGadgetIds[0];
      await request(app.getHttpServer())
        .delete(`/gadgets/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      await request(app.getHttpServer()).get(`/gadgets/${id}`).expect(404);
    });
  });

  // -------------------------------------------------------------------------
  describe('Swagger / OpenAPI', () => {
    it('/api/docs (GET) - сторінка Swagger UI [200 text/html]', () =>
      request(app.getHttpServer())
        .get('/api/docs')
        .expect(200)
        .expect('Content-Type', /text\/html/));

    it('/api/docs-json (GET) - специфікація OpenAPI 3.0', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200)
        .expect('Content-Type', /application\/json/);

      const spec = res.body as {
        openapi: string;
        info: { title: string };
        paths: Record<
          string,
          Record<string, { tags?: string[]; security?: unknown[] }>
        >;
        components: {
          securitySchemes: Record<string, { scheme: string }>;
          schemas: Record<string, { properties: Record<string, unknown> }>;
        };
      };
      expect(spec.openapi).toMatch(/^3\.0/);
      expect(spec.info.title).toContain('Гаджети та електроніка');
      expect(spec.paths['/gadgets'].post.tags).toEqual([
        'Гаджети та електроніка',
      ]);
      expect(spec.paths['/gadgets'].post.security).toEqual([
        { 'access-token': [] },
      ]);
      expect(spec.paths['/gadgets'].get.security).toBeUndefined();
      expect(spec.components.securitySchemes['access-token'].scheme).toBe(
        'bearer',
      );
      expect(spec.components.schemas.CreateGadgetDto.properties).toMatchObject({
        price: expect.objectContaining({ example: 45000 }),
        ramGb: expect.objectContaining({ minimum: 1, maximum: 1024 }),
      });
    });
  });
});
