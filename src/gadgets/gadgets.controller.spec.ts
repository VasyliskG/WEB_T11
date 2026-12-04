import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { Response } from 'express';
import { GadgetsController } from './gadgets.controller';
import { GadgetsService } from './gadgets.service';
import { RequestIdService } from '../shared/request-id/request-id.service';
import { CreateGadgetDto } from './dto/create-gadget.dto';
import { GadgetAggregateDto } from './dto/gadget-aggregate.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';

const GADGET_ID = '6d0f3c8e-1b2a-4e5f-9a7b-1c2d3e4f5a6b';

describe('GadgetsController', () => {
  let controller: GadgetsController;
  let mockService: Record<
    | 'findAll'
    | 'findOne'
    | 'findFullAggregate'
    | 'create'
    | 'createTransactional'
    | 'replaceTransactional'
    | 'update'
    | 'remove'
    | 'removePermanently'
    | 'restore',
    jest.Mock
  >;

  const gadget = { id: GADGET_ID, title: 'Pro Laptop 16', price: 45000 };

  beforeEach(async () => {
    // Сервіс повністю замінено mock-об'єктом з підставними відповідями
    mockService = {
      findAll: jest.fn().mockResolvedValue({
        data: [gadget],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      }),
      findOne: jest.fn().mockResolvedValue(gadget),
      findFullAggregate: jest
        .fn()
        .mockResolvedValue({ ...gadget, features: [], warranty: null }),
      create: jest
        .fn()
        .mockImplementation((dto: CreateGadgetDto) =>
          Promise.resolve({ id: GADGET_ID, ...dto }),
        ),
      createTransactional: jest.fn().mockResolvedValue(gadget),
      replaceTransactional: jest.fn().mockResolvedValue(gadget),
      update: jest.fn().mockResolvedValue({ ...gadget, price: 40000 }),
      remove: jest.fn().mockResolvedValue(undefined),
      removePermanently: jest.fn().mockResolvedValue(undefined),
      restore: jest.fn().mockResolvedValue({
        message: 'Сутність успішно відновлена',
        data: gadget,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [GadgetsController],
      providers: [
        { provide: GadgetsService, useValue: mockService },
        {
          provide: RequestIdService,
          useValue: { getId: jest.fn().mockReturnValue('req-123') },
        },
      ],
    }).compile();

    controller = module.get<GadgetsController>(GadgetsController);
  });

  it('повинен бути визначений', () => {
    expect(controller).toBeDefined();
  });

  it('create: повинен передати DTO у сервіс і повернути створений гаджет', async () => {
    const dto: CreateGadgetDto = { title: 'Смарт-годинник', price: 7999 };

    const result = await controller.create(dto);

    expect(mockService.create).toHaveBeenCalledWith(dto);
    expect(mockService.create).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ id: GADGET_ID, ...dto });
  });

  it('findAll: повинен викликати сервіс із query та встановити X-Request-Id', async () => {
    const query = { page: 1, limit: 10 } as PaginationQueryDto;
    const response = { setHeader: jest.fn() } as unknown as Response;

    const result = await controller.findAll(query, response);

    expect(mockService.findAll).toHaveBeenCalledWith(query);
    expect(response.setHeader).toHaveBeenCalledWith('X-Request-Id', 'req-123');
    expect(result.data).toHaveLength(1);
  });

  it('findOne: повинен повернути гаджет за ID', async () => {
    await expect(controller.findOne(GADGET_ID)).resolves.toEqual(gadget);
    expect(mockService.findOne).toHaveBeenCalledWith(GADGET_ID);
  });

  it('findOne: повинен прокинути NotFoundException із сервісу', async () => {
    mockService.findOne.mockRejectedValueOnce(
      new NotFoundException('Сутність не знайдена'),
    );

    await expect(controller.findOne(GADGET_ID)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('findFull: повинен делегувати findFullAggregate', async () => {
    await controller.findFull(GADGET_ID);
    expect(mockService.findFullAggregate).toHaveBeenCalledWith(GADGET_ID);
  });

  it('update: повинен передати id та DTO у сервіс', async () => {
    const result = await controller.update(GADGET_ID, { price: 40000 });

    expect(mockService.update).toHaveBeenCalledWith(GADGET_ID, {
      price: 40000,
    });
    expect(result.price).toBe(40000);
  });

  it('транзакційні маршрути: повинні делегувати create/replace', async () => {
    const dto: GadgetAggregateDto = { title: 'Агрегат', price: 100 };

    await controller.createTransactional(dto);
    await controller.replaceTransactional(GADGET_ID, dto);

    expect(mockService.createTransactional).toHaveBeenCalledWith(dto);
    expect(mockService.replaceTransactional).toHaveBeenCalledWith(
      GADGET_ID,
      dto,
    );
  });

  it('remove / removePermanently / restore: повинні викликати відповідні методи сервісу', async () => {
    await expect(controller.remove(GADGET_ID)).resolves.toBeUndefined();
    await expect(
      controller.removePermanently(GADGET_ID),
    ).resolves.toBeUndefined();
    const restored = await controller.restore(GADGET_ID);

    expect(mockService.remove).toHaveBeenCalledWith(GADGET_ID);
    expect(mockService.removePermanently).toHaveBeenCalledWith(GADGET_ID);
    expect(restored.message).toBe('Сутність успішно відновлена');
  });
});
