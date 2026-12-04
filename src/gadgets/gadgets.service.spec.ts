import {
  BadRequestException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { GadgetsService } from './gadgets.service';
import { GadgetEntity } from './entities/gadget.entity';
import { FeatureEntity } from '../features/entities/feature.entity';
import { BrandEntity } from '../brands/entities/brand.entity';
import { WarrantyEntity } from '../warranties/entities/warranty.entity';
import { SlugService } from '../shared/slug/slug.service';
import { CreateGadgetDto } from './dto/create-gadget.dto';
import { GadgetAggregateDto } from './dto/gadget-aggregate.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';

const GADGET_ID = '6d0f3c8e-1b2a-4e5f-9a7b-1c2d3e4f5a6b';
const BRAND_ID = '3f1c2a4e-8b7d-4c1a-9f2e-5d6b7a8c9e01';

/** Ланцюжковий mock QueryBuilder: кожен «будівельний» метод повертає себе */
function createQueryBuilderMock() {
  const qb = {
    leftJoinAndSelect: jest.fn(),
    innerJoinAndSelect: jest.fn(),
    innerJoin: jest.fn(),
    where: jest.fn(),
    andWhere: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    skip: jest.fn(),
    take: jest.fn(),
    getOne: jest.fn(),
    getMany: jest.fn().mockResolvedValue([]),
    getManyAndCount: jest.fn(),
  };
  for (const key of [
    'leftJoinAndSelect',
    'innerJoinAndSelect',
    'innerJoin',
    'where',
    'andWhere',
    'orderBy',
    'addOrderBy',
    'skip',
    'take',
  ] as const) {
    qb[key].mockReturnValue(qb);
  }
  return qb;
}

type QueryBuilderMock = ReturnType<typeof createQueryBuilderMock>;

function createManagerMock(qb: QueryBuilderMock) {
  return {
    createQueryBuilder: jest.fn().mockReturnValue(qb),
    existsBy: jest.fn(),
    create: jest.fn((_entity: unknown, data: object = {}) => ({ ...data })),
    merge: jest.fn((_entity: unknown, target: object, data: object) =>
      Object.assign(target, data),
    ),
    save: jest.fn((entity: object) =>
      Promise.resolve({ id: GADGET_ID, ...entity }),
    ),
    findOne: jest.fn().mockResolvedValue(null),
    findOneBy: jest.fn(),
    remove: jest.fn(),
  };
}

type ManagerMock = ReturnType<typeof createManagerMock>;

describe('GadgetsService', () => {
  let service: GadgetsService;
  let qb: QueryBuilderMock;
  let manager: ManagerMock;
  let mockRepo: {
    manager: ManagerMock;
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    findOneBy: jest.Mock;
    merge: jest.Mock;
    softDelete: jest.Mock;
    delete: jest.Mock;
    restore: jest.Mock;
    count: jest.Mock;
    decrement: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let mockDataSource: { transaction: jest.Mock };
  let mockSlug: { generateSlug: jest.Mock };

  // Логи сервісу ([TX], seed, помилки) не потрібні у виводі тестів
  beforeAll(() => {
    for (const level of ['log', 'warn', 'error'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
  });
  afterAll(() => jest.restoreAllMocks());

  beforeEach(async () => {
    // Arrange: свіжі mock-и для кожного тесту — тести не впливають один на одного
    qb = createQueryBuilderMock();
    manager = createManagerMock(qb);
    mockRepo = {
      manager,
      create: jest.fn().mockImplementation((dto: object) => ({ ...dto })),
      save: jest
        .fn()
        .mockImplementation((item: object) =>
          Promise.resolve({ id: GADGET_ID, ...item }),
        ),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      merge: jest.fn((target: object, data: object) =>
        Object.assign(target, data),
      ),
      softDelete: jest.fn().mockResolvedValue({ affected: 1 }),
      delete: jest.fn(),
      restore: jest.fn().mockResolvedValue({ affected: 1 }),
      count: jest.fn(),
      decrement: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
    // transaction(cb) просто виконує callback з mock-менеджером
    mockDataSource = {
      transaction: jest.fn((cb: (m: ManagerMock) => unknown) => cb(manager)),
    };
    mockSlug = {
      generateSlug: jest.fn((title: string) =>
        title.toLowerCase().replace(/\s+/g, '-'),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GadgetsService,
        { provide: getRepositoryToken(GadgetEntity), useValue: mockRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: SlugService, useValue: mockSlug },
      ],
    }).compile();

    service = module.get<GadgetsService>(GadgetsService);
  });

  it('повинен бути визначений', () => {
    expect(service).toBeDefined();
  });

  // -------------------------------------------------------------------------
  describe('create', () => {
    const dto: CreateGadgetDto = {
      title: 'Ігровий ноутбук Pro',
      price: 45000,
      ramGb: 16,
    };

    it('повинен успішно створити новий гаджет', async () => {
      // Arrange: після save сервіс перечитує повний агрегат
      const aggregate = { id: GADGET_ID, ...dto, features: [], warranty: null };
      qb.getOne.mockResolvedValue(aggregate);

      // Act
      const result = await service.create(dto);

      // Assert
      expect(result).toEqual(aggregate);
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: dto.title,
          price: dto.price,
          ramGb: 16,
          brandId: null,
          slug: 'ігровий-ноутбук-pro',
          features: [],
        }),
      );
      expect(mockRepo.save).toHaveBeenCalledTimes(1);
      expect(mockSlug.generateSlug).toHaveBeenCalledWith(dto.title);
      expect(qb.where).toHaveBeenCalledWith('gadget.id = :id', {
        id: GADGET_ID,
      });
    });

    it('повинен перевикористати наявні фічі та створити нові (cascade)', async () => {
      const existing5g = { id: 'f-1', name: '5G' };
      qb.getMany.mockResolvedValue([existing5g]);
      qb.getOne.mockResolvedValue({ id: GADGET_ID });

      await service.create({ ...dto, features: ['5g', 'NFC', 'nfc'] });

      // дублікати без урахування регістру відкинуто; 5G взято з БД, NFC — нова
      expect(qb.where).toHaveBeenCalledWith(
        'LOWER(feature.name) IN (:...names)',
        { names: ['5g', 'nfc'] },
      );
      expect(manager.create).toHaveBeenCalledWith(FeatureEntity, {
        name: 'nfc',
      });
      const saved = mockRepo.save.mock.calls[0][0] as GadgetEntity;
      expect(saved.features).toEqual([existing5g, { name: 'nfc' }]);
    });

    it('повинен прив’язати наявний бренд за brandId', async () => {
      manager.existsBy.mockResolvedValue(true);
      qb.getOne.mockResolvedValue({ id: GADGET_ID });

      await service.create({ ...dto, brandId: BRAND_ID });

      expect(manager.existsBy).toHaveBeenCalledWith(BrandEntity, {
        id: BRAND_ID,
      });
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ brandId: BRAND_ID }),
      );
    });

    it('повинен викидати NotFoundException, якщо бренд не існує, і не зберігати гаджет', async () => {
      manager.existsBy.mockResolvedValue(false);

      await expect(
        service.create({ ...dto, brandId: BRAND_ID }),
      ).rejects.toThrow(NotFoundException);
      expect(mockRepo.save).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  describe('findOne', () => {
    it('повинен повернути гаджет за коректним ID', async () => {
      const gadget = { id: GADGET_ID, title: 'Смартфон', brand: null };
      mockRepo.findOne.mockResolvedValue(gadget);

      const result = await service.findOne(GADGET_ID);

      expect(result).toBe(gadget);
      expect(mockRepo.findOne).toHaveBeenCalledWith({
        where: { id: GADGET_ID },
        relations: { brand: true },
      });
    });

    it('повинен викидати NotFoundException, якщо гаджет не знайдено', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('non-existent-id')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findOne('non-existent-id')).rejects.toThrow(
        'Сутність з ID non-existent-id не знайдена',
      );
    });
  });

  describe('findFullAggregate', () => {
    it('повинен завантажити brand, features та warranty одним запитом', async () => {
      const aggregate = { id: GADGET_ID, warranty: { durationMonths: 24 } };
      qb.getOne.mockResolvedValue(aggregate);

      await expect(service.findFullAggregate(GADGET_ID)).resolves.toBe(
        aggregate,
      );
      expect(qb.leftJoinAndSelect).toHaveBeenCalledWith(
        'gadget.warranty',
        'warranty',
      );
    });

    it('повинен викидати NotFoundException для відсутнього агрегата', async () => {
      qb.getOne.mockResolvedValue(null);

      await expect(service.findFullAggregate(GADGET_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // -------------------------------------------------------------------------
  describe('findAll', () => {
    const baseQuery = {
      page: 2,
      limit: 5,
      sortBy: 'price',
      order: 'ASC',
    } as PaginationQueryDto;

    it('повинен повернути сторінку даних із метаданими пагінації', async () => {
      const rows = [{ id: '1' }, { id: '2' }];
      qb.getManyAndCount.mockResolvedValue([rows, 12]);

      const result = await service.findAll(baseQuery);

      expect(result).toEqual({
        data: rows,
        meta: { total: 12, page: 2, limit: 5, totalPages: 3 },
      });
      expect(qb.skip).toHaveBeenCalledWith(5);
      expect(qb.take).toHaveBeenCalledWith(5);
      expect(qb.orderBy).toHaveBeenCalledWith('gadget.price', 'ASC');
      // без фільтрів — LEFT JOIN (гаджети без бренду теж потрапляють у вибірку)
      expect(qb.leftJoinAndSelect).toHaveBeenCalledWith(
        'gadget.brand',
        'brand',
      );
    });

    it('повинен фільтрувати за брендом (INNER JOIN) та екранувати пошук LIKE', async () => {
      qb.getManyAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll({
        ...baseQuery,
        brand: 'TechCorp',
        search: '100%_off',
      } as PaginationQueryDto);

      expect(qb.innerJoinAndSelect).toHaveBeenCalledWith(
        'gadget.brand',
        'brand',
        'LOWER(brand.name) = LOWER(:brand)',
        { brand: 'TechCorp' },
      );
      expect(qb.andWhere).toHaveBeenCalledWith('gadget.title ILIKE :search', {
        search: '%100\\%\\_off%',
      });
      expect(result.meta.totalPages).toBe(0);
    });

    it('повинен фільтрувати за фічею через підзапит', async () => {
      qb.getManyAndCount.mockResolvedValue([[], 0]);

      await service.findAll({
        ...baseQuery,
        feature: '5G',
      } as PaginationQueryDto);

      expect(qb.innerJoinAndSelect).toHaveBeenCalledWith(
        'gadget.features',
        'feature',
      );
      expect(qb.andWhere).toHaveBeenCalledWith(expect.any(Function), {
        feature: '5G',
      });
    });
  });

  // -------------------------------------------------------------------------
  describe('update', () => {
    it('повинен викидати NotFoundException, якщо гаджет відсутній', async () => {
      mockRepo.findOneBy.mockResolvedValue(null);

      await expect(service.update(GADGET_ID, { price: 100 })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('повинен змінити лише передані поля та перегенерувати slug', async () => {
      const gadget = {
        id: GADGET_ID,
        title: 'Старий',
        slug: 'staryi',
        price: 10,
      };
      mockRepo.findOneBy.mockResolvedValue(gadget);
      qb.getOne.mockResolvedValue({ ...gadget, title: 'Новий' });

      await service.update(GADGET_ID, { title: 'Новий', features: [] });

      expect(mockRepo.merge).toHaveBeenCalledWith(gadget, { title: 'Новий' });
      expect(gadget).toMatchObject({
        title: 'Новий',
        slug: 'новий',
        price: 10,
      });
      expect(mockRepo.save).toHaveBeenCalledWith(gadget);
    });

    it('повинен перевірити й змінити бренд', async () => {
      const gadget = { id: GADGET_ID, brandId: null as string | null };
      mockRepo.findOneBy.mockResolvedValue(gadget);
      manager.existsBy.mockResolvedValue(true);
      qb.getOne.mockResolvedValue(gadget);

      await service.update(GADGET_ID, { brandId: BRAND_ID });

      expect(gadget.brandId).toBe(BRAND_ID);
    });
  });

  // -------------------------------------------------------------------------
  describe('remove / removePermanently / restore', () => {
    it("remove: повинен м'яко видалити наявний гаджет", async () => {
      mockRepo.findOne.mockResolvedValue({ id: GADGET_ID });

      await service.remove(GADGET_ID);

      expect(mockRepo.softDelete).toHaveBeenCalledWith(GADGET_ID);
    });

    it('remove: не повинен викликати softDelete для відсутнього гаджета', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.remove(GADGET_ID)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRepo.softDelete).not.toHaveBeenCalled();
    });

    it('removePermanently: повинен видалити запис', async () => {
      mockRepo.delete.mockResolvedValue({ affected: 1 });

      await expect(
        service.removePermanently(GADGET_ID),
      ).resolves.toBeUndefined();
      expect(mockRepo.delete).toHaveBeenCalledWith(GADGET_ID);
    });

    it('removePermanently: повинен викидати NotFoundException, якщо нічого не видалено', async () => {
      mockRepo.delete.mockResolvedValue({ affected: 0 });

      await expect(service.removePermanently(GADGET_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("restore: повинен відновити м'яко видалений гаджет", async () => {
      const restored = { id: GADGET_ID, deletedAt: null };
      mockRepo.findOne
        .mockResolvedValueOnce({ id: GADGET_ID, deletedAt: new Date() })
        .mockResolvedValueOnce(restored);

      const result = await service.restore(GADGET_ID);

      expect(mockRepo.restore).toHaveBeenCalledWith(GADGET_ID);
      expect(result).toEqual({
        message: 'Сутність успішно відновлена',
        data: restored,
      });
    });

    it('restore: не повинен викликати restore для активного гаджета', async () => {
      const active = { id: GADGET_ID, deletedAt: null };
      mockRepo.findOne.mockResolvedValue(active);

      await service.restore(GADGET_ID);

      expect(mockRepo.restore).not.toHaveBeenCalled();
    });

    it('restore: повинен викидати NotFoundException для відсутнього гаджета', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.restore(GADGET_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('decreaseStock: повинен атомарно зменшити залишок', async () => {
      await service.decreaseStock(GADGET_ID, 3);

      expect(mockRepo.decrement).toHaveBeenCalledWith(
        { id: GADGET_ID },
        'stock',
        3,
      );
    });
  });

  // -------------------------------------------------------------------------
  describe('транзакційний агрегат', () => {
    const aggregateDto: GadgetAggregateDto = {
      title: 'Флагманський смартфон',
      price: 39999,
      brand: 'TechCorp',
      features: ['5G'],
      warranty: { durationMonths: 24, conditions: 'Офіційна гарантія' },
    };

    it('createTransactional: повинен зберегти гаджет, бренд і гарантію в одній транзакції', async () => {
      const brand = { id: BRAND_ID, name: 'TechCorp' };
      const full = { id: GADGET_ID, title: aggregateDto.title };
      // 1) пошук бренду, 2) повний агрегат наприкінці
      qb.getOne.mockResolvedValueOnce(brand).mockResolvedValueOnce(full);

      const result = await service.createTransactional(aggregateDto);

      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
      expect(result).toBe(full);
      expect(manager.create).toHaveBeenCalledWith(WarrantyEntity, {
        gadget: { id: GADGET_ID },
      });
      // save: гаджет + гарантія; новий бренд не створювався
      expect(manager.save).toHaveBeenCalledTimes(2);
      expect(manager.create).not.toHaveBeenCalledWith(
        BrandEntity,
        expect.anything(),
      );
    });

    it("createTransactional: повинен викидати BadRequestException (ROLLBACK) при від'ємній ціні", async () => {
      qb.getOne.mockResolvedValue(null); // бренд не знайдено — буде створено

      await expect(
        service.createTransactional({ ...aggregateDto, price: -100 }),
      ).rejects.toThrow(BadRequestException);
      // гарантія після невдалої перевірки ціни вже не зберігається
      expect(manager.create).not.toHaveBeenCalledWith(
        WarrantyEntity,
        expect.anything(),
      );
    });

    it('createTransactional: повинен відкотити транзакцію при simulateFailure', async () => {
      qb.getOne.mockResolvedValue({ id: BRAND_ID });

      await expect(
        service.createTransactional({ ...aggregateDto, simulateFailure: true }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('replaceTransactional: повинен викидати NotFoundException для відсутнього гаджета', async () => {
      manager.findOneBy.mockResolvedValue(null);

      await expect(
        service.replaceTransactional(GADGET_ID, aggregateDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('replaceTransactional: повинен видалити гарантію, якщо її немає в новому агрегаті', async () => {
      const existing = { id: GADGET_ID, title: 'Старий' };
      const currentWarranty = { id: 'w-1' };
      manager.findOneBy.mockResolvedValue(existing);
      manager.findOne.mockResolvedValue(currentWarranty);
      qb.getOne.mockResolvedValue({ id: GADGET_ID });

      await service.replaceTransactional(GADGET_ID, {
        title: 'Новий',
        price: 100,
      });

      expect(manager.remove).toHaveBeenCalledWith(currentWarranty);
    });
  });

  // -------------------------------------------------------------------------
  describe('onModuleInit (початкові дані)', () => {
    it('не повинен додавати дані, якщо таблиця не порожня', async () => {
      mockRepo.count.mockResolvedValue(3);

      await service.onModuleInit();

      expect(mockDataSource.transaction).not.toHaveBeenCalled();
    });

    it('повинен заповнити порожню таблицю трьома гаджетами', async () => {
      mockRepo.count.mockResolvedValue(0);
      qb.getOne.mockResolvedValue({ id: GADGET_ID });

      await service.onModuleInit();

      expect(mockDataSource.transaction).toHaveBeenCalledTimes(3);
    });

    it('повинен прокинути помилку, якщо таблиці не існує', async () => {
      mockRepo.count.mockRejectedValue(new Error('relation does not exist'));

      await expect(service.onModuleInit()).rejects.toThrow(
        'relation does not exist',
      );
    });
  });
});
