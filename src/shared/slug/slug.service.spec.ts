import { SlugService } from './slug.service';

describe('SlugService', () => {
  const service = new SlugService();

  it.each([
    ['Флагманський смартфон', 'flahmanskyi-smartfon'],
    ['Pro Laptop 16', 'pro-laptop-16'],
    ["Під'їзд — Щастя!", 'pidizd-shchastia'],
    ['  Café  Déjà vu  ', 'cafe-deja-vu'],
  ])('%s → %s', (title, slug) => {
    expect(service.generateSlug(title)).toBe(slug);
  });
});
