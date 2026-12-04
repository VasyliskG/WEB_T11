import { ApiProperty } from '@nestjs/swagger';

/** Схема тіла помилки, яке формують GlobalExceptionFilter / DatabaseExceptionFilter */
export class ErrorResponseDto {
  @ApiProperty({ example: false })
  success: boolean;

  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: '2026-12-04T10:00:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: '/gadgets' })
  path: string;

  @ApiProperty({ example: 'POST' })
  method: string;

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({
    description: 'Повідомлення або масив повідомлень валідації',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['price must be a positive number'],
  })
  message: string | string[];
}
