import { ArgumentsHost, Logger } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { DatabaseExceptionFilter } from './database-exception.filter';

function pgError(code: string, detail?: string): QueryFailedError {
  return new QueryFailedError(
    'INSERT ...',
    [],
    Object.assign(new Error('pg'), { code, detail }),
  );
}

describe('DatabaseExceptionFilter', () => {
  const filter = new DatabaseExceptionFilter();
  let status: jest.Mock;
  let json: jest.Mock;
  let host: ArgumentsHost;

  beforeAll(() => Logger.overrideLogger(false));
  afterAll(() => Logger.overrideLogger(true));

  beforeEach(() => {
    json = jest.fn();
    status = jest.fn().mockReturnValue({ json });
    host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({ url: '/brands', method: 'POST' }),
      }),
    } as unknown as ArgumentsHost;
  });

  it('23505 unique_violation → 409 Conflict', () => {
    filter.catch(
      pgError('23505', 'Key (name)=(TechCorp) already exists.'),
      host,
    );

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'Conflict',
        message: 'Порушено унікальність: Key (name)=(TechCorp) already exists.',
      }),
    );
  });

  it('23503 foreign_key_violation → 409 Conflict', () => {
    filter.catch(pgError('23503'), host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Порушено зовнішній ключ:' }),
    );
  });

  it('інші помилки БД → 500 без розкриття деталей', () => {
    filter.catch(pgError('42P01', 'relation "x" does not exist'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'Internal Server Error',
        message: 'Помилка бази даних',
      }),
    );
  });
});
