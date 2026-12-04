import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/*
 * Класи лише для документації відповідей (OpenAPI). Сутності TypeORM
 * не розмічаються декораторами Swagger, щоб не змішувати шари.
 */

export class BrandSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'TechCorp' })
  name: string;

  @ApiPropertyOptional({ example: 'Україна', nullable: true, type: String })
  country: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

export class FeatureDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: '5G' })
  name: string;
}

export class WarrantyResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 24 })
  durationMonths: number;

  @ApiProperty({ example: 'Повна офіційна гарантія виробника' })
  conditions: string;
}

export class GadgetResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '6d0f3c8e-1b2a-4e5f-9a7b-1c2d3e4f5a6b',
  })
  id: string;

  @ApiProperty({ example: 'Ігровий ноутбук Pro 16' })
  title: string;

  @ApiProperty({ example: 'ihrovyi-noutbuk-pro-16' })
  slug: string;

  @ApiProperty({ example: 45000 })
  price: number;

  @ApiPropertyOptional({
    example: 'Intel Core i7-13700H',
    nullable: true,
    type: String,
  })
  cpu: string | null;

  @ApiPropertyOptional({ example: 16, nullable: true, type: Number })
  ramGb: number | null;

  @ApiProperty({ example: true })
  isAvailable: boolean;

  @ApiProperty({ example: 8 })
  stock: number;

  @ApiPropertyOptional({ nullable: true, type: String })
  description: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  brandId: string | null;

  @ApiPropertyOptional({ type: () => BrandSummaryDto, nullable: true })
  brand: BrandSummaryDto | null;

  @ApiPropertyOptional({
    type: () => [FeatureDto],
    description: 'Є у /full, POST, PATCH та списку',
  })
  features?: FeatureDto[];

  @ApiPropertyOptional({
    type: () => WarrantyResponseDto,
    nullable: true,
    description: 'Лише в повному агрегаті',
  })
  warranty?: WarrantyResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  deletedAt: Date | null;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 3 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 1 })
  totalPages: number;
}

export class PaginatedGadgetsDto {
  @ApiProperty({ type: () => [GadgetResponseDto] })
  data: GadgetResponseDto[];

  @ApiProperty({ type: () => PaginationMetaDto })
  meta: PaginationMetaDto;
}

export class RestoreGadgetResponseDto {
  @ApiProperty({ example: 'Сутність успішно відновлена' })
  message: string;

  @ApiProperty({ type: () => GadgetResponseDto })
  data: GadgetResponseDto;
}
