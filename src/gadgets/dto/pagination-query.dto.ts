import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const GADGET_SORT_FIELDS = [
  'createdAt',
  'title',
  'price',
  'ramGb',
  'stock',
] as const;
export type GadgetSortField = (typeof GADGET_SORT_FIELDS)[number];

export class PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Номер сторінки',
    example: 1,
    default: 1,
    minimum: 1,
    type: 'integer',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page має бути цілим числом' })
  @Min(1, { message: 'page must not be less than 1' })
  readonly page: number = 1;

  @ApiPropertyOptional({
    description: 'Розмір сторінки',
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 100,
    type: 'integer',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit має бути цілим числом' })
  @Min(1, { message: 'limit must not be less than 1' })
  @Max(100, { message: 'limit must not be greater than 100' })
  readonly limit: number = 10;

  @ApiPropertyOptional({
    description: 'Пошук за назвою (ILIKE)',
    example: 'ноутбук',
  })
  @IsOptional()
  @IsString({ message: 'search має бути рядком' })
  @MaxLength(150)
  readonly search?: string;

  @ApiPropertyOptional({
    description: 'Поле сортування',
    enum: GADGET_SORT_FIELDS,
    default: 'createdAt',
  })
  @IsOptional()
  @IsIn(GADGET_SORT_FIELDS, {
    message: `sortBy має бути одним із: ${GADGET_SORT_FIELDS.join(', ')}`,
  })
  readonly sortBy: GadgetSortField = 'createdAt';

  @ApiPropertyOptional({
    description: 'Напрям сортування',
    enum: ['ASC', 'DESC'],
    default: 'DESC',
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC'], { message: 'order має бути ASC або DESC' })
  readonly order: 'ASC' | 'DESC' = 'DESC';

  /** Фільтр M:N: id (UUID) або назва фічі, напр. ?feature=5G */
  @ApiPropertyOptional({
    description: 'Фільтр M:N — UUID або назва фічі',
    example: '5G',
  })
  @IsOptional()
  @IsString({ message: 'feature має бути рядком' })
  @MaxLength(80)
  readonly feature?: string;

  /** Фільтр M:1: назва бренду, напр. ?brand=TechCorp */
  @ApiPropertyOptional({
    description: 'Фільтр M:1 — назва бренду',
    example: 'TechCorp',
  })
  @IsOptional()
  @IsString({ message: 'brand має бути рядком' })
  @MaxLength(100)
  readonly brand?: string;
}
