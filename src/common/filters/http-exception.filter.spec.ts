import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { GlobalExceptionFilter } from './http-exception.filter';

function createHost() {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ url: '/gadgets', method: 'POST' }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('GlobalExceptionFilter', () => {
  const filter = new GlobalExceptionFilter();

  it('формує уніфіковану відповідь з масивом повідомлень валідації', () => {
    const { host, status, json } = createHost();

    filter.catch(
      new BadRequestException(['price must be a positive number']),
      host,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 400,
        path: '/gadgets',
        method: 'POST',
        error: 'Bad Request',
        message: ['price must be a positive number'],
      }),
    );
  });

  it('підтримує рядкову відповідь і виводить назву статусу', () => {
    const { host, json } = createHost();

    filter.catch(new HttpException('Teapot', 418), host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'I Am A Teapot', message: 'Teapot' }),
    );
  });

  it('повертає 404 з повідомленням сервісу', () => {
    const { host, status, json } = createHost();

    filter.catch(new NotFoundException('Сутність не знайдена'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'Not Found',
        message: 'Сутність не знайдена',
      }),
    );
  });

  it("повертає 'Error' для нестандартного коду", () => {
    const { host, json } = createHost();

    filter.catch(new HttpException('x', 599), host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Error' }),
    );
  });
});
