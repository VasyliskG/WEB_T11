import { ArgumentMetadata } from '@nestjs/common';
import { TrimPipe } from './trim.pipe';

describe('TrimPipe', () => {
  const pipe = new TrimPipe();
  const body: ArgumentMetadata = { type: 'body' };

  it('обрізає рядки рекурсивно в об’єктах і масивах', () => {
    expect(
      pipe.transform(
        {
          title: '  Phone  ',
          features: [' 5G ', ' NFC'],
          nested: { a: ' x ' },
        },
        body,
      ),
    ).toEqual({ title: 'Phone', features: ['5G', 'NFC'], nested: { a: 'x' } });
  });

  it('не змінює числа, null та екземпляри класів', () => {
    const date = new Date();
    expect(pipe.transform({ price: 10, cpu: null, date }, body)).toEqual({
      price: 10,
      cpu: null,
      date,
    });
  });

  it('не чіпає custom-параметри (напр. @CurrentUser())', () => {
    const user = { email: ' a@b.c ' };
    expect(pipe.transform(user, { type: 'custom' })).toBe(user);
  });
});
