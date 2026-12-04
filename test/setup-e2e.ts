/**
 * Змінні середовища для E2E (виконується до імпорту AppModule).
 * Підключення до БД береться з .env (docker compose), SQL-лог вимикається.
 */
import { config } from 'dotenv';

config({ quiet: true });
process.env.DB_LOGGING = 'false';
