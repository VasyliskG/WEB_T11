import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from '../dto/error-response.dto';

/** Ім'я схеми безпеки з DocumentBuilder.addBearerAuth(..., 'access-token') */
export const BEARER_AUTH = 'access-token';

const ERROR_NAMES: Partial<Record<HttpStatus, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.UNAUTHORIZED]: 'Unauthorized',
  [HttpStatus.FORBIDDEN]: 'Forbidden',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Internal Server Error',
};

/**
 * Відповідь-помилка зі схемою ErrorResponseDto і прикладом саме для цього
 * статус-коду (інакше Swagger показує однаковий приклад для всіх кодів).
 */
export const ApiErrorResponse = (
  status: HttpStatus,
  description: string,
  message: string | string[],
  path = '/gadgets',
) =>
  ApiResponse({
    status,
    description,
    type: ErrorResponseDto,
    example: {
      success: false,
      statusCode: status,
      timestamp: '2026-12-04T10:00:00.000Z',
      path,
      method: 'POST',
      error: ERROR_NAMES[status] ?? 'Error',
      message,
    },
  });

/** Захищений маршрут: замок у Swagger UI + відповіді 401/403 */
export const ApiProtected = (rolesDescription: string) =>
  applyDecorators(
    ApiBearerAuth(BEARER_AUTH),
    ApiErrorResponse(
      HttpStatus.UNAUTHORIZED,
      'Відсутній, прострочений або невалідний JWT access token',
      'Unauthorized',
    ),
    ApiErrorResponse(
      HttpStatus.FORBIDDEN,
      `Недостатньо прав. Дозволено: ${rolesDescription}`,
      'Недостатньо прав для виконання операції',
    ),
  );

export const ApiValidationError = (
  description = 'Некоректні вхідні дані (ValidationPipe)',
  message: string[] = [
    'price must be a positive number',
    'ramGb must not be less than 1',
  ],
  path?: string,
) => ApiErrorResponse(HttpStatus.BAD_REQUEST, description, message, path);

export const ApiEntityNotFound = (
  description = 'Сутність з таким ID не знайдена',
  message = 'Сутність з ID 6d0f3c8e-1b2a-4e5f-9a7b-1c2d3e4f5a6b не знайдена',
) => ApiErrorResponse(HttpStatus.NOT_FOUND, description, message);
