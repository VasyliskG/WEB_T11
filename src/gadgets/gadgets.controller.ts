import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { GadgetsService } from './gadgets.service';
import { CreateGadgetDto } from './dto/create-gadget.dto';
import { UpdateGadgetDto } from './dto/update-gadget.dto';
import { GadgetAggregateDto } from './dto/gadget-aggregate.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import {
  GadgetResponseDto,
  PaginatedGadgetsDto,
  RestoreGadgetResponseDto,
} from './dto/gadget-response.dto';
import { RequestIdService } from '../shared/request-id/request-id.service';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/enums/role.enum';
import {
  ApiEntityNotFound,
  ApiErrorResponse,
  ApiProtected,
  ApiValidationError,
} from '../common/swagger/api-responses.decorator';

const STAFF = 'ADMIN, STORE_MANAGER';

@ApiTags('Гаджети та електроніка')
@Controller('gadgets')
export class GadgetsController {
  constructor(
    private readonly gadgetsService: GadgetsService,
    private readonly requestIdService: RequestIdService,
  ) {}

  /** GET /gadgets?feature=5G&brand=TechCorp&search=...&page=1&limit=10 */
  @Public()
  @Get()
  @ApiOperation({
    summary: 'Каталог гаджетів з пагінацією, пошуком і фільтрами',
    description:
      'Публічний маршрут. Фільтри: brand (M:1), feature (M:N, назва або UUID), ' +
      'search (ILIKE за назвою). Повертає заголовок X-Request-Id.',
  })
  @ApiOkResponse({
    description: 'Сторінка каталогу',
    type: PaginatedGadgetsDto,
  })
  @ApiValidationError(
    'Некоректні параметри запиту (page, limit, sortBy, order)',
  )
  findAll(
    @Query() query: PaginationQueryDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader('X-Request-Id', this.requestIdService.getId());
    return this.gadgetsService.findAll(query);
  }

  /** Повний агрегат: brand (M:1) + features (M:N) + warranty (1:1) */
  @Public()
  @Get(':id/full')
  @ApiOperation({
    summary: 'Повний агрегат гаджета: бренд, фічі, гарантія',
  })
  @ApiOkResponse({ description: 'Гаджет знайдено', type: GadgetResponseDto })
  @ApiValidationError('id не є UUID', ['Validation failed (uuid is expected)'])
  @ApiEntityNotFound('Гаджет не знайдено')
  findFull(@Param('id', ParseUUIDPipe) id: string) {
    return this.gadgetsService.findFullAggregate(id);
  }

  /** Гаджет з вкладеним брендом (relations: ['brand']) */
  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Отримати гаджет за ID (з брендом)' })
  @ApiOkResponse({ description: 'Гаджет знайдено', type: GadgetResponseDto })
  @ApiValidationError('id не є UUID', ['Validation failed (uuid is expected)'])
  @ApiEntityNotFound('Гаджет не знайдено')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.gadgetsService.findOne(id);
  }

  /** Створення агрегата в одній транзакції */
  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  @Post('transactional')
  @ApiOperation({
    summary:
      'Транзакційне створення агрегата (гаджет + бренд + фічі + гарантія)',
    description:
      "Від'ємна ціна або simulateFailure=true → ROLLBACK усіх змін у транзакції.",
  })
  @ApiProtected(STAFF)
  @ApiCreatedResponse({
    description: 'Агрегат збережено',
    type: GadgetResponseDto,
  })
  @ApiValidationError("Помилка валідації DTO або від'ємна ціна (ROLLBACK)", [
    "Ціна не може бути від'ємною. Транзакцію відкочено.",
  ])
  @ApiErrorResponse(
    HttpStatus.INTERNAL_SERVER_ERROR,
    'simulateFailure=true — штучний збій, ROLLBACK',
    'Імітація збою після збереження гаджета, фіч і гарантії. Транзакцію відкочено.',
  )
  createTransactional(@Body() dto: GadgetAggregateDto) {
    return this.gadgetsService.createTransactional(dto);
  }

  /** Повна заміна агрегата в одній транзакції */
  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  @Put(':id/transactional')
  @ApiOperation({ summary: 'Транзакційна повна заміна агрегата' })
  @ApiProtected(STAFF)
  @ApiOkResponse({ description: 'Агрегат замінено', type: GadgetResponseDto })
  @ApiValidationError()
  @ApiEntityNotFound('Гаджет не знайдено')
  replaceTransactional(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GadgetAggregateDto,
  ) {
    return this.gadgetsService.replaceTransactional(id, dto);
  }

  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  @Post()
  @ApiOperation({ summary: 'Створення нової одиниці гаджета' })
  @ApiProtected(STAFF)
  @ApiCreatedResponse({
    description: 'Гаджет успішно додано до бази',
    type: GadgetResponseDto,
  })
  @ApiValidationError(
    "Некоректні дані: порожня назва, від'ємна ціна, ramGb поза 1–1024 тощо",
  )
  @ApiEntityNotFound(
    'Бренд з brandId не знайдено',
    'Бренд з ID 3f1c2a4e-8b7d-4c1a-9f2e-5d6b7a8c9e01 не знайдено',
  )
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'Порушено обмеження цілісності БД',
    'Порушено унікальність: Key (name)=(5G) already exists.',
  )
  create(@Body() dto: CreateGadgetDto) {
    return this.gadgetsService.create(dto);
  }

  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  @Patch(':id/restore')
  @ApiOperation({ summary: "Відновлення м'яко видаленого гаджета" })
  @ApiProtected(STAFF)
  @ApiOkResponse({
    description: 'Гаджет відновлено',
    type: RestoreGadgetResponseDto,
  })
  @ApiValidationError('id не є UUID', ['Validation failed (uuid is expected)'])
  @ApiEntityNotFound('Гаджет не знайдено')
  restore(@Param('id', ParseUUIDPipe) id: string) {
    return this.gadgetsService.restore(id);
  }

  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  @Patch(':id')
  @ApiOperation({ summary: 'Часткове оновлення гаджета' })
  @ApiProtected(STAFF)
  @ApiOkResponse({ description: 'Гаджет оновлено', type: GadgetResponseDto })
  @ApiValidationError()
  @ApiEntityNotFound('Гаджет або бренд не знайдено')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateGadgetDto) {
    return this.gadgetsService.update(id, dto);
  }

  /** Фізичне видалення — спрацьовують ON DELETE CASCADE для warranty та gadget_features */
  // Незворотна операція — лише адміністратор
  @Roles(Role.ADMIN)
  @Delete(':id/permanent')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Фізичне видалення гаджета (каскадно — гарантія та зв’язки з фічами)',
  })
  @ApiProtected('лише ADMIN')
  @ApiNoContentResponse({ description: 'Гаджет видалено назавжди' })
  @ApiValidationError('id не є UUID', ['Validation failed (uuid is expected)'])
  @ApiEntityNotFound('Гаджет не знайдено')
  removePermanently(@Param('id', ParseUUIDPipe) id: string) {
    return this.gadgetsService.removePermanently(id);
  }

  /** М'яке видалення (deletedAt) */
  @Roles(Role.ADMIN, Role.STORE_MANAGER)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "М'яке видалення гаджета (deletedAt)" })
  @ApiProtected(STAFF)
  @ApiNoContentResponse({ description: "Гаджет м'яко видалено" })
  @ApiValidationError('id не є UUID', ['Validation failed (uuid is expected)'])
  @ApiEntityNotFound('Гаджет не знайдено')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.gadgetsService.remove(id);
  }
}
