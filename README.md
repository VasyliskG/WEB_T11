# Практична робота № 11

## Тема: Автоматизоване тестування та документування API

## Варіант

**Варіант 1: гаджети та електроніка.** Проєкт продовжує практичну роботу № 10 (каталог гаджетів, бренди, фічі, гарантії, замовлення, JWT + RBAC, WebSocket/SSE/email). У ПР № 11 додано автоматизовані тести, звіти покриття, документацію OpenAPI та контейнеризацію.

| Параметр | Реалізація |
|---|---|
| Тематичний розділ Swagger (`@ApiTags`) | `Гаджети та електроніка` |
| Сутності для тестів | `GadgetsService`, `GadgetsController` |
| Граничний випадок валідації | від'ємна/нульова ціна; RAM `0`, `-8`, `2048` (поза 1–1024), `7.5` (не ціле) |
| Swagger UI | `GET /api/docs` |
| Специфікація OpenAPI 3.0 | `GET /api/docs-json` (JSON), `GET /api/docs-yaml` (YAML) |

## Стек

NestJS 11, Jest 29 + ts-jest, Supertest 7, `@nestjs/swagger` 11 + `swagger-ui-express`, TypeORM + PostgreSQL 16, Docker (multi-stage, `node:22-alpine`), Docker Compose V2.

## Результати

| Набір | Результат |
|---|---|
| Unit-тести (`npm test`) | **9 suites, 63 tests: усі пройшли** |
| E2E-тести (`npm run test:e2e`) | **1 suite, 24 tests: усі пройшли** |
| Покриття `gadgets.service.ts` | Stmts 98.47 %, Branch 92.53 %, Funcs 96.29 %, Lines 98.42 % |
| Покриття `gadgets.controller.ts` | Stmts 100 %, Funcs 100 %, Lines 100 % |
| Покриття протестованих модулів (gadgets, guards, filters, pipes, slug) | Stmts 92.15 %, Branch 86.14 %, Lines 93.91 % |
| Покриття всього `src/` | Stmts 42.4 %, Branch 32.47 %, Funcs 32.6 %, Lines 42.45 % |

Загальне покриття нижче, бо модулі ПР № 8–10 поза темою варіанта (`orders`, `notifications`, `auth.service`, `users`) unit-тестами не покривалися. Повні логи лежать у [`docs/logs/`](docs/logs).

## Структура (нове та змінене)

```text
Dockerfile                          # multi-stage: builder (npm ci + build + prune) → runner (alpine, USER node)
.dockerignore                       # node_modules, dist, .git, .env, coverage, docs, test …
docker-compose.yml                  # postgres :5436, mailpit, api (profile "app", :3080)
render.yaml                         # Render Blueprint: Postgres + Docker-сервіс
tsconfig.spec.json                  # CommonJS-конфіг для Jest і `npm run typecheck`
test/
├── gadgets.e2e-spec.ts             # 24 E2E-тести (Supertest, реальна БД)
├── jest-e2e.json                   # конфіг E2E
├── setup-e2e.ts                    # .env + DB_LOGGING=false
└── esm-interop.transformer.js      # трансформер для ESM-only @nestjs/* v12 (див. нижче)
src/
├── main.ts                         # bootstrap: static, CORS, configureApp(), setupSwagger()
├── app.setup.ts                    # configureApp() (pipes/filters/interceptors) + setupSwagger()
├── common/
│   ├── dto/error-response.dto.ts   # схема тіла помилки GlobalExceptionFilter
│   └── swagger/api-responses.decorator.ts  # ApiProtected, ApiErrorResponse, ApiValidationError, ApiEntityNotFound
├── gadgets/
│   ├── gadgets.service.spec.ts     # 31 unit-тест сервісу (mock Repository/DataSource/SlugService)
│   ├── gadgets.controller.spec.ts  # 9 unit-тестів контролера (mock GadgetsService)
│   ├── gadgets.controller.ts       # @ApiTags, @ApiOperation, @ApiResponse 200/201/204/400/401/403/404/409
│   └── dto/
│       ├── create-gadget.dto.ts    # @ApiProperty для всіх полів; ramGb 1–1024
│       ├── update-gadget.dto.ts    # PartialType з @nestjs/swagger
│       ├── gadget-aggregate.dto.ts # @ApiProperty, вкладений WarrantyDto
│       ├── pagination-query.dto.ts # @ApiPropertyOptional для query-параметрів
│       └── gadget-response.dto.ts  # схеми відповідей (Gadget, Brand, Feature, Warranty, Paginated)
├── auth/
│   ├── auth.controller.ts          # @ApiTags('Автентифікація'), login → accessToken для «Authorize»
│   ├── dto/auth-response.dto.ts
│   └── guards/*.spec.ts            # JwtAuthGuard (@Public), RolesGuard (403)
├── common/{filters,pipes,transformers}/*.spec.ts
└── shared/slug/slug.service.spec.ts
docs/
├── logs/                           # unit-tests.log, e2e-tests.log, coverage-full.log, coverage-tested-modules.log
└── screenshots/
```

## Запуск

```bash
cp .env.example .env              # замінити JWT_*_SECRET: openssl rand -hex 32
docker compose up -d              # PostgreSQL :5436, Mailpit :1025 / http://localhost:8025
npm install
npm run migration:run
npm run seed:users                # admin@example.com / manager@example.com
npm run start:dev                 # http://localhost:3000, Swagger: http://localhost:3000/api/docs
```

### Тести

```bash
npm test                          # unit-тести (без БД)
npm run test:cov                  # unit + покриття: таблиця в терміналі + coverage/lcov-report/index.html
npm run test:e2e                  # E2E: потрібні docker compose up -d та migration:run
npm run test:e2e:cov              # E2E + покриття (coverage-e2e/)
npm run test:all                  # test:cov + test:e2e
npm run typecheck                 # перевірка типів у *.spec.ts (ts-jest лише транспілює)
```

## Рівень 1. Unit-тести сервісу та базовий Swagger

### `gadgets.service.spec.ts`

Тестовий модуль `Test.createTestingModule()` отримує замість реальних залежностей mock-об'єкти:

```typescript
{ provide: getRepositoryToken(GadgetEntity), useValue: mockRepo },  // create, save, findOne, findOneBy, merge, softDelete, delete …
{ provide: DataSource, useValue: mockDataSource },                  // transaction(cb) → cb(mockManager)
{ provide: SlugService, useValue: mockSlug },
```

`GadgetsService` широко використовує QueryBuilder (`findAll`, `findFullAggregate`, `resolveFeatures`), тому `createQueryBuilderMock()` повертає ланцюжковий mock: кожен метод-будівельник (`leftJoinAndSelect`, `where`, `skip`…) повертає сам себе, а термінальні `getOne` / `getMany` / `getManyAndCount` налаштовуються в кожному тесті. Тести побудовані за шаблоном AAA (Arrange — Act — Assert), mock-и перестворюються в `beforeEach`.

| Група | Що перевіряється |
|---|---|
| `create` | успішне створення: повернений агрегат, `save` викликано 1 раз, slug згенеровано, `brandId: null`; перевикористання наявних фіч і cascade-створення нових (дублікати без урахування регістру відкидаються); прив'язка бренду; `NotFoundException` для неіснуючого бренду **без виклику `save`** |
| `findOne` | позитивний (запис знайдено, `relations: { brand: true }`) і негативний (`NotFoundException` з текстом) сценарії |
| `findFullAggregate` | join `brand`/`features`/`warranty`; 404 |
| `findAll` | метадані пагінації (`skip`, `take`, `totalPages`), сортування; фільтр бренду через INNER JOIN; екранування `%` і `_` у LIKE; фільтр фічі через підзапит |
| `update` | 404 без `save`; часткове оновлення лише переданих полів; перегенерація slug; зміна бренду |
| `remove` / `removePermanently` / `restore` / `decreaseStock` | soft delete; 404 для `affected: 0`; відновлення лише видаленого запису |
| транзакції | `createTransactional` в одній транзакції; від'ємна ціна → `BadRequestException` (ROLLBACK) **до** збереження гарантії; `simulateFailure` → `InternalServerErrorException`; `replaceTransactional` видаляє гарантію, якої немає в новому агрегаті |
| `onModuleInit` | seed лише для порожньої таблиці; помилка відсутньої таблиці прокидається |

### Swagger

`setupSwagger()` у `src/app.setup.ts`:

```typescript
const config = new DocumentBuilder()
  .setTitle('Gadget Store API — Гаджети та електроніка')
  .setDescription('Технічна документація REST API інтернет-магазину гаджетів (варіант 1). …')
  .setVersion('1.0')
  .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
  .build();
SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config), {
  jsonDocumentUrl: 'api/docs-json',
  yamlDocumentUrl: 'api/docs-yaml',
  swaggerOptions: { persistAuthorization: true }, // токен не зникає після перезавантаження сторінки
});
```

Контролер позначено `@ApiTags('Гаджети та електроніка')`, кожен маршрут має `@ApiOperation({ summary })`. Інші контролери теж отримали теги: `Автентифікація`, `Бренди`, `Фічі (характеристики)`, `Замовлення`, `Сповіщення (SSE)`.

## Рівень 2. Unit-тести контролера, повна документація, покриття

### `gadgets.controller.spec.ts`

`GadgetsService` замінено mock-об'єктом з підставними відповідями (`jest.fn().mockResolvedValue(...)`), `RequestIdService` повертає `'req-123'`. Перевіряється, що `create`, `findAll`, `findOne`, `findFull`, `update`, `createTransactional`, `replaceTransactional`, `remove`, `removePermanently` і `restore` викликають відповідні методи сервісу з правильними аргументами; що `findAll` ставить заголовок `X-Request-Id`; що `NotFoundException` із сервісу прокидається назовні.

### DTO та відповіді

- `CreateGadgetDto`, `UpdateGadgetDto`, `GadgetAggregateDto` (+ вкладений `WarrantyDto`), `PaginationQueryDto`, `LoginDto`, `RegisterDto`: кожне поле має `@ApiProperty` / `@ApiPropertyOptional` з `description`, реалістичним `example`, типом і обмеженнями (`minimum`, `maximum`, `maxLength`, `enum`, `format: 'uuid'`). Обмеження в Swagger збігаються з class-validator.
- `UpdateGadgetDto` тепер успадковує `PartialType` з `@nestjs/swagger` замість `@nestjs/mapped-types`. Інакше `@ApiProperty` не потрапили б у схему оновлення.
- Схеми відповідей описані окремими класами (`GadgetResponseDto`, `PaginatedGadgetsDto`, `ErrorResponseDto` …), тож сутності TypeORM не змішуються з документацією.
- Композиційні декоратори в `common/swagger/api-responses.decorator.ts` прибирають повтори:
  - `ApiProtected(roles)` = `@ApiBearerAuth('access-token')` + `401` + `403`;
  - `ApiValidationError()` → `400`, `ApiEntityNotFound()` → `404`;
  - `ApiErrorResponse(status, description, message)` задає **окремий приклад для кожного коду**. Без цього Swagger показує той самий приклад зі схеми `ErrorResponseDto` для 400, 401, 403 і 404.
- Захищені маршрути позначені замком. Кнопка **Authorize** приймає `accessToken` з `POST /auth/login` (без префікса `Bearer`). Публічні `GET /gadgets*` не мають `security` у специфікації, і E2E-тест це перевіряє.

### Покриття

`npm run test:cov` друкує таблицю (`Statements`, `Branches`, `Functions`, `Lines`) і генерує HTML-звіт `coverage/lcov-report/index.html`. З підрахунку виключено файли без логіки, які тестуються лише запуском застосунку: `main.ts`, `*.module.ts`, міграції, seed, `data-source.ts`.

Непокриті рядки `gadgets.service.ts` 127–136 — це колбек підзапиту фільтра фічі (`qb.andWhere((outer) => …)`). Unit-тест перевіряє, що колбек передано, але сам SQL-підзапит має сенс перевіряти лише на реальній БД. Гілки контролера (75 %) — це гілки, які TypeScript генерує для метаданих декораторів, а не логіка коду.

## Рівень 3. E2E та експорт OpenAPI

`test/gadgets.e2e-spec.ts` піднімає повний `AppModule` і застосовує **той самий** конвеєр, що й `main.ts`, через `configureApp(app)`: `TrimPipe` → `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` → `JwtAuthGuard` → `RolesGuard` → контролер → `GlobalExceptionFilter` / `DatabaseExceptionFilter`. Supertest передає `app.getHttpServer()` напряму, тому мережевий порт не відкривається.

- Працює реальний PostgreSQL з `docker compose`. `MailService` замінено через `overrideProvider`, бо SMTP для каталогу не потрібен.
- У `beforeAll` тест сам створює ADMIN-користувача (через публічну реєстрацію ADMIN отримати не можна) і CUSTOMER через `POST /auth/register`, потім логіниться обома. Імена містять `Date.now()`, щоб паралельні запуски не конфліктували.
- `afterAll` видаляє створені гаджети, фічі й користувачів, тож база після тестів залишається чистою.

| Група | Тести |
|---|---|
| Створення | `POST /gadgets` → **201**, перевірка структури (UUID, slug, `price` як число, фічі, `warranty: null`); `GET /gadgets/:id` і пряма перевірка в БД; обрізання пробілів `TrimPipe` |
| Валідація (варіант 1) | **400** з масивом повідомлень: порожня назва + від'ємна ціна + RAM 0 одним запитом; окремо ціна `-1`, `0`, `"1000"`; RAM `0`, `-8`, `2048`, `7.5`; назва з пробілів; зайве поле (`forbidNonWhitelisted`); некоректні дані не потрапили в БД |
| Захист | без токена `POST` і `DELETE` → **401**; підроблений токен → **401**; роль `CUSTOMER` → **403**; `GET /gadgets` публічний → 200 + `X-Request-Id` |
| Пошук/видалення | неіснуючий UUID → 404; не-UUID → 400; soft delete адміном → 204, після чого GET → 404 |
| Swagger | `/api/docs` → 200 `text/html`; `/api/docs-json` → OpenAPI `3.0.x`, тег варіанта, `security` на POST і його відсутність на GET, bearer-схема, `ramGb` має `minimum: 1, maximum: 1024` |

### Експорт специфікації

```bash
curl -s http://localhost:3000/api/docs-json -o openapi.json   # JSON (OpenAPI 3.0.0)
curl -s http://localhost:3000/api/docs-yaml -o openapi.yaml   # YAML
```

```text
> curl -I http://localhost:3000/api/docs
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Content-Length: 3137
```

## Технічна примітка: Jest і ESM-only пакети

`@nestjs/typeorm`, `@nestjs/jwt`, `@nestjs/passport` і `@nestjs/mapped-types` версії 12 поставляються лише як ESM (`"type": "module"`). Node 22 завантажує їх через `require(esm)`, а Jest працює в CommonJS і падає з `SyntaxError: Unexpected token 'export'`. Рішення:

1. `transformIgnorePatterns` пропускає ці пакети через трансформер.
2. `tsconfig.spec.json` (`module: commonjs`, `allowJs`) перетворює їх на CJS.
3. `test/esm-interop.transformer.js` (обгортка над ts-jest) прибирає рядок `const require = createRequire(import.meta.url)`, бо в CJS `require` уже оголошений, а `import.meta` недоступний.

Продакшн-код при цьому не змінюється.

## Бонус. Docker та деплой

**Dockerfile** (multi-stage):

- `builder` (`node:22-alpine`): `npm ci` → `nest build` → `npm prune --omit=dev`. Маніфести копіюються окремо, щоб шар `node_modules` кешувався.
- `runner` (`node:22-alpine`): лише `dist/`, prod `node_modules`, `public/`; `NODE_ENV=production`; користувач `node` (не root); `HEALTHCHECK` по `/api/docs-json`; перед стартом виконує міграції зі скомпільованого `dist/database/data-source.js`.
- Компілятор TypeScript, Jest, ts-node, `@nestjs/cli`, сирці й тести у фінальний образ не потрапляють.

```bash
docker compose --profile app up -d --build                         # postgres + mailpit + api
docker exec nest_store_api_t11 node dist/database/seeds/users.seed.js
# Swagger: http://localhost:3080/api/docs
```

Перевірено локально: контейнер має стан `healthy`, міграції й seed виконуються, `GET /api/docs` → 200, `POST /gadgets` без токена → 401, `GET /auth/me` з токеном → 200.

**Деплой на Render:** `render.yaml` описує безкоштовну PostgreSQL і Docker-сервіс, змінні `DB_*` підставляються з бази, JWT-секрети генеруються автоматично. Кроки: Dashboard → New → Blueprint → вибрати репозиторій → задати `SEED_*_PASSWORD` → після деплою в Shell сервісу виконати `node dist/database/seeds/users.seed.js`. Swagger буде доступний за адресою `https://<service>.onrender.com/api/docs`.

> У production refresh-cookie має прапорець `secure`, тож працює лише через HTTPS (Render надає його автоматично). Bearer-авторизація у Swagger від цього не залежить.

## Скриншоти

| # | Опис |
|---|---|
| 1 | ![unit](docs/screenshots/01-unit-tests.png) `npm test`: тести `GadgetsService` і `GadgetsController` |
| 2 | ![e2e](docs/screenshots/02-e2e-tests.png) `npm run test:e2e`: 24/24 |
| 3 | ![cov](docs/screenshots/03-coverage-console.png) підсумок `npm run test:cov` |
| 4 | ![cov-mod](docs/screenshots/04-coverage-tested-modules.png) таблиця покриття протестованих модулів |
| 5 | ![cov-html](docs/screenshots/05-coverage-html-gadgets.png) HTML-звіт `coverage/lcov-report`: `src/gadgets` |
| 6 | ![swagger](docs/screenshots/06-swagger-overview.png) Swagger UI: усі розділи |
| 7 | ![post-docs](docs/screenshots/07-swagger-post-gadgets-docs.png) `POST /gadgets`: тіло, коди 201/400/401/403/404/409 |
| 8 | ![auth](docs/screenshots/08-swagger-authorized.png) «Authorize»: Bearer-токен прийнято |
| 9 | ![201](docs/screenshots/09-swagger-try-post-201.png) Try it out з токеном → 201 Created |
| 10 | ![400](docs/screenshots/10-swagger-try-post-400.png) Try it out: від'ємна ціна + RAM 2048 → 400 |
| 11 | ![schema](docs/screenshots/11-swagger-schema-create-gadget.png) схема `CreateGadgetDto` |
| 12 | ![json](docs/screenshots/12-openapi-json.png) `/api/docs-json` |

## Відповіді на контрольні питання

1. **Unit, інтеграційні, E2E.** Unit-тест перевіряє один клас або метод в ізоляції, усі залежності замінено mock-ами (`gadgets.service.spec.ts`). Інтеграційний тест перевіряє взаємодію кількох реальних компонентів, наприклад сервіс разом зі справжньою БД. E2E-тест перевіряє систему ззовні так, як її бачить клієнт: HTTP-запит проходить увесь конвеєр до БД і назад (`gadgets.e2e-spec.ts`). Що вищий рівень, то повільніші тести і то більше вони виявляють помилок взаємодії, а не логіки.
2. **Мокування.** Ізолює логіку сервісу від БД, мережі та інших модулів. Тести стають швидкими й детермінованими, і можна відтворити рідкісні ситуації: запис не знайдено, `affected: 0`, помилку БД. Крім того, можна перевірити сам факт виклику (`toHaveBeenCalledWith`), наприклад що `save` не викликається, коли бренд не існує.
3. **`Test.createTestingModule()` і `getRepositoryToken()`.** Перший створює тестовий IoC-контейнер Nest з указаними провайдерами, `compile()` будує граф залежностей, а `module.get()` дістає екземпляр. `getRepositoryToken(GadgetEntity)` повертає той самий токен впровадження, який використовує `@InjectRepository(GadgetEntity)`. Через нього можна підмінити репозиторій через `useValue`.
4. **AAA.** *Arrange* готує дані та налаштовує mock-и, *Act* викликає метод, що тестується, *Assert* перевіряє результат і побічні ефекти.
5. **Supertest без порту.** `request(app.getHttpServer())` отримує об'єкт `http.Server`. Якщо сервер ще не слухає порт, Supertest сам запускає його на ефемерному порту `127.0.0.1` і закриває після запиту. Фіксований порт не потрібен, тож тести не конфліктують із запущеним застосунком.
6. **Code coverage.** Частка коду, виконаного під час тестів. *Statements*: виконані інструкції; *Branches*: пройдені гілки `if`, `?:`, `??`, `&&`; *Functions*: викликані функції; *Lines*: виконані рядки. Високе покриття не гарантує правильності коду, але низьке точно показує неперевірені місця.
7. **OpenAPI / Swagger.** OpenAPI — машиночитаний стандарт опису REST API: шляхи, параметри, схеми, коди відповідей, безпека. Swagger UI робить з нього інтерактивну документацію. Оскільки специфікація генерується з коду, вона не розходиться з реалізацією. Запити можна виконувати прямо з браузера, а за специфікацією можна генерувати клієнтів (`openapi-generator`) та імпортувати її в Postman.
8. **Декоратори `@nestjs/swagger`.** Для DTO: `@ApiProperty`, `@ApiPropertyOptional`, а також `PartialType`, `PickType`, `OmitType` з `@nestjs/swagger`. Для маршрутів: `@ApiTags`, `@ApiOperation`, `@ApiResponse` (і скорочення `@ApiOkResponse`, `@ApiCreatedResponse`, `@ApiNotFoundResponse` …), `@ApiParam`, `@ApiQuery`, `@ApiBody`, `@ApiBearerAuth`, `@ApiCookieAuth`.
9. **Multi-stage build.** Збірка потребує компілятора, devDependencies і сирців, а для запуску вистачає `dist/` і prod-залежностей. Фінальний етап копіює лише потрібне з `builder`. Образ виходить меншим, з меншою поверхнею атаки (без компіляторів і тестових інструментів) і швидше розгортається. Шари з `node_modules` кешуються окремо від коду.
