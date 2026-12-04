import { decimalTransformer } from './decimal.transformer';

describe('decimalTransformer', () => {
  it('перетворює decimal-рядок з БД на число', () => {
    expect(decimalTransformer.from('45000.50')).toBe(45000.5);
  });

  it('зберігає null/undefined', () => {
    expect(decimalTransformer.from(null)).toBeNull();
    expect(decimalTransformer.from(undefined)).toBeUndefined();
  });

  it('передає число в БД без змін', () => {
    expect(decimalTransformer.to(19.99)).toBe(19.99);
  });
});
