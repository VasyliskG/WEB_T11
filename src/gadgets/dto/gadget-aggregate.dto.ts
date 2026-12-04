import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { RAM_GB_MAX, RAM_GB_MIN } from './create-gadget.dto';

export class WarrantyDto {
  @ApiProperty({
    description: 'Тривалість гарантії, місяців (1–60)',
    example: 24,
    type: 'integer',
    minimum: 1,
    maximum: 60,
  })
  @IsInt({ message: 'durationMonths має бути цілим числом' })
  @Min(1, { message: 'durationMonths must not be less than 1' })
  @Max(60, { message: 'durationMonths must not be greater than 60' })
  readonly durationMonths: number;

  @ApiProperty({
    description: 'Умови гарантійного обслуговування',
    example: 'Повна офіційна гарантія виробника',
    maxLength: 2000,
  })
  @IsString({ message: 'conditions має бути рядком' })
  @IsNotEmpty({ message: "conditions є обов'язковим" })
  @MaxLength(2000)
  readonly conditions: string;
}

/**
 * Повний агрегат гаджета (гаджет + бренд + фічі + гарантія) для
 * транзакційного створення (POST) та повної заміни (PUT).
 *
 * Ціна навмисно НЕ перевіряється тут через @IsPositive: перевірка виконується
 * бізнес-логікою всередині транзакції ПІСЛЯ збереження частини даних, щоб
 * продемонструвати rollback.
 */
export class GadgetAggregateDto {
  @ApiProperty({
    description: 'Назва гаджета (3–150 символів)',
    example: 'Флагманський смартфон X',
    minLength: 3,
    maxLength: 150,
  })
  @IsString({ message: 'title має бути рядком' })
  @IsNotEmpty({ message: "title є обов'язковим" })
  @MinLength(3, { message: 'title має містити щонайменше 3 символи' })
  @MaxLength(150, { message: 'title має містити не більше 150 символів' })
  readonly title: string;

  @ApiProperty({
    description:
      "Вартість у грн. Від'ємна ціна проходить валідацію DTO, але відхиляється " +
      'всередині транзакції (демонстрація ROLLBACK → 400)',
    example: 39999,
    type: Number,
  })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'price має бути числом' })
  readonly price: number;

  @ApiPropertyOptional({
    description: 'Модель процесора',
    example: 'Snapdragon 8 Gen 3',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'cpu має бути рядком' })
  @MaxLength(100)
  readonly cpu?: string;

  @ApiPropertyOptional({
    description: `Обсяг оперативної пам'яті, ГБ (ціле ${RAM_GB_MIN}–${RAM_GB_MAX})`,
    example: 12,
    type: 'integer',
    minimum: RAM_GB_MIN,
    maximum: RAM_GB_MAX,
  })
  @IsOptional()
  @IsInt({ message: 'ramGb має бути цілим числом' })
  @Min(RAM_GB_MIN, { message: `ramGb must not be less than ${RAM_GB_MIN}` })
  @Max(RAM_GB_MAX, {
    message: `ramGb must not be greater than ${RAM_GB_MAX}`,
  })
  readonly ramGb?: number;

  @ApiPropertyOptional({
    description: 'Кількість на складі',
    example: 10,
    type: 'integer',
    minimum: 0,
  })
  @IsOptional()
  @IsInt({ message: 'stock має бути цілим числом' })
  @Min(0, { message: "stock не може бути від'ємним" })
  readonly stock?: number;

  @ApiPropertyOptional({ description: 'Опис товару', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  readonly description?: string;

  @ApiPropertyOptional({ description: 'Доступність до продажу', example: true })
  @IsOptional()
  @IsBoolean({ message: 'isAvailable має бути boolean' })
  readonly isAvailable?: boolean;

  /** Назва бренду: знаходиться або створюється в межах транзакції */
  @ApiPropertyOptional({
    description: 'Назва бренду — знаходиться або створюється в транзакції',
    example: 'TechCorp',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'brand має бути рядком (назва бренду)' })
  @IsNotEmpty()
  @MaxLength(100)
  readonly brand?: string;

  @ApiPropertyOptional({
    description: 'Назви фіч (M:N), без дублікатів, до 20',
    example: ['5G', 'OLED 120Hz', 'NFC'],
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'features має бути масивом рядків' })
  @ArrayMaxSize(20)
  @ArrayUnique({ message: 'features не повинен містити дублікатів' })
  @IsString({ each: true, message: 'кожна фіча має бути рядком' })
  @IsNotEmpty({ each: true })
  @MaxLength(80, { each: true })
  readonly features?: string[];

  @ApiPropertyOptional({
    description: 'Гарантія (1:1). Відсутність у PUT видаляє наявну гарантію',
    type: () => WarrantyDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => WarrantyDto)
  readonly warranty?: WarrantyDto;

  /** Штучний збій наприкінці транзакції (після збереження всіх рядків) */
  @ApiPropertyOptional({
    description: 'Імітувати збій наприкінці транзакції (→ 500 + ROLLBACK)',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  readonly simulateFailure?: boolean;
}
