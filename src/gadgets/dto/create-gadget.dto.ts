import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Допустимий обсяг оперативної пам'яті гаджета, ГБ */
export const RAM_GB_MIN = 1;
export const RAM_GB_MAX = 1024;

export class CreateGadgetDto {
  @ApiProperty({
    description: 'Назва гаджета (3–150 символів)',
    example: 'Ігровий ноутбук Pro 16',
    minLength: 3,
    maxLength: 150,
  })
  @IsString({ message: 'title має бути рядком' })
  @IsNotEmpty({ message: "title є обов'язковим" })
  @MinLength(3, { message: 'title має містити щонайменше 3 символи' })
  @MaxLength(150, { message: 'title має містити не більше 150 символів' })
  readonly title: string;

  @ApiProperty({
    description: 'Вартість у грн (додатне число, до 2 знаків після коми)',
    example: 45000.0,
    type: Number,
    exclusiveMinimum: true,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'price має бути числом' })
  @IsPositive({ message: 'price must be a positive number' })
  readonly price: number;

  @ApiPropertyOptional({
    description: 'Модель процесора',
    example: 'Intel Core i7-13700H',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'cpu має бути рядком' })
  @MaxLength(100, { message: 'cpu має містити не більше 100 символів' })
  readonly cpu?: string;

  @ApiPropertyOptional({
    description: `Обсяг оперативної пам'яті, ГБ (ціле ${RAM_GB_MIN}–${RAM_GB_MAX})`,
    example: 16,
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
    example: 8,
    type: 'integer',
    minimum: 0,
    default: 0,
  })
  @IsOptional()
  @IsInt({ message: 'stock має бути цілим числом' })
  @Min(0, { message: "stock не може бути від'ємним" })
  readonly stock?: number;

  @ApiPropertyOptional({
    description: 'Опис товару',
    example: 'Ноутбук для роботи, навчання та ігор',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'description має бути рядком' })
  @MaxLength(500)
  readonly description?: string;

  @ApiPropertyOptional({
    description: 'Чи доступний товар до продажу',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isAvailable має бути boolean' })
  readonly isAvailable?: boolean;

  /** Зв'язок M:1 — id наявного бренду */
  @ApiPropertyOptional({
    description: 'UUID наявного бренду (зв’язок M:1)',
    example: '3f1c2a4e-8b7d-4c1a-9f2e-5d6b7a8c9e01',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4', { message: 'brandId має бути UUID' })
  readonly brandId?: string;

  /** Зв'язок M:N — назви фіч; нові створюються автоматично (cascade: true) */
  @ApiPropertyOptional({
    description:
      'Назви фіч (M:N). Відсутні у БД створюються автоматично; без дублікатів, до 20',
    example: ['Wi-Fi 7', 'OLED 120Hz'],
    type: [String],
    maxItems: 20,
    uniqueItems: true,
  })
  @IsOptional()
  @IsArray({ message: 'features має бути масивом рядків' })
  @ArrayMaxSize(20)
  @ArrayUnique({ message: 'features не повинен містити дублікатів' })
  @IsString({ each: true, message: 'кожна фіча має бути рядком' })
  @IsNotEmpty({ each: true, message: 'назва фічі не може бути порожньою' })
  @MaxLength(80, { each: true })
  readonly features?: string[];
}
