/**
 * Jest-трансформер для ESM-only пакетів @nestjs/* v12 (typeorm, jwt,
 * passport, mapped-types). Jest працює в CommonJS, тому ці файли
 * транспілюються ts-jest у CJS. Деякі з них оголошують
 *   const require = createRequire(import.meta.url);
 * — у CJS `require` уже існує, а `import.meta` недоступний, тож перед
 * транспіляцією такий рядок прибирається, а інші `import.meta.url`
 * замінюються на еквівалент для CommonJS.
 */
const tsJest = require('ts-jest').default;

const NODE_MODULES = /[\\/]node_modules[\\/]/;
const CREATE_REQUIRE =
  /^\s*const\s+require\s*=\s*createRequire\(\s*import\.meta\.url\s*\);?\s*$/m;

function patchEsm(source, filename) {
  if (!NODE_MODULES.test(filename) || !source.includes('import.meta')) {
    return source;
  }
  return source
    .replace(CREATE_REQUIRE, '')
    .replace(
      /import\.meta\.url/g,
      "require('node:url').pathToFileURL(__filename).href",
    );
}

module.exports = {
  createTransformer(options) {
    const inner = tsJest.createTransformer(options);
    return {
      ...inner,
      process(source, filename, config) {
        return inner.process(patchEsm(source, filename), filename, config);
      },
      processAsync(source, filename, config) {
        return inner.processAsync(patchEsm(source, filename), filename, config);
      },
      getCacheKey(source, filename, config) {
        return inner.getCacheKey(patchEsm(source, filename), filename, config);
      },
    };
  },
};
