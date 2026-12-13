const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');

const servicePath = path.resolve(
  __dirname,
  '../src/modules/product/product.service.js'
);
const originalLoad = Module._load;
let productService;
let repository;
let repositoryCalls;
let cacheCalls;

const loadServiceWithFakes = () => {
  cacheCalls = { gets: 0, sets: 0 };
  repositoryCalls = {
    categories: [],
    brands: [],
    productQuery: null
  };
  repository = {
    findActiveCategoryIdsByName: async name => {
      repositoryCalls.categories.push(name);
      return name === 'Áo sơ mi' ? ['category-1'] : [];
    },
    findActiveBrandIdsByName: async name => {
      repositoryCalls.brands.push(name);
      return name === 'FashionHub' ? ['brand-1'] : [];
    },
    findProductsClient: async query => {
      repositoryCalls.productQuery = query;
      return {
        products: [],
        totalItems: 0
      };
    }
  };

  Module._load = function (request, parent, isMain) {
    if (
      parent?.filename === servicePath &&
      request === './product.repository'
    ) {
      return repository;
    }

    if (
      parent?.filename === servicePath &&
      request === '../../shared/cache/redisCache'
    ) {
      return {
        get: async () => {
          cacheCalls.gets += 1;
          return null;
        },
        set: async () => {
          cacheCalls.sets += 1;
        }
      };
    }

    return originalLoad.call(this, request, parent, isMain);
  };

  delete require.cache[servicePath];
  productService = require(servicePath);
  Module._load = originalLoad;
};

test('AI product filters resolve category and brand names to active IDs', async () => {
  loadServiceWithFakes();

  await productService.getProductsClient({
    categoryName: 'Áo sơ mi',
    brandName: 'FashionHub',
    color: 'Xanh',
    size: 'M',
    minPrice: 300000,
    maxPrice: 600000,
    inStockOnly: true,
    page: 1,
    limit: 6
  });

  assert.deepEqual(repositoryCalls.categories, ['Áo sơ mi']);
  assert.deepEqual(repositoryCalls.brands, ['FashionHub']);
  assert.equal(repositoryCalls.productQuery.categoryId, 'category-1');
  assert.equal(repositoryCalls.productQuery.brandId, 'brand-1');
  assert.equal(repositoryCalls.productQuery.color, 'Xanh');
  assert.equal(repositoryCalls.productQuery.size, 'M');
  assert.equal(repositoryCalls.productQuery.minPrice, 300000);
  assert.equal(repositoryCalls.productQuery.maxPrice, 600000);
  assert.equal(repositoryCalls.productQuery.inStockOnly, true);
  assert.deepEqual(cacheCalls, { gets: 0, sets: 0 });
});

test('unknown AI category returns no products instead of dropping the filter', async () => {
  loadServiceWithFakes();

  const result = await productService.getProductsClient({
    categoryName: 'Danh mục không tồn tại',
    page: 1,
    limit: 6
  });

  assert.deepEqual(result.products, []);
  assert.equal(repositoryCalls.productQuery, null);
});

test('zero is preserved as an explicit minimum or maximum price filter', async () => {
  loadServiceWithFakes();

  await productService.getProductsClient({
    categoryName: 'Áo sơ mi',
    minPrice: 0,
    maxPrice: 0,
    inStockOnly: true,
    page: 1,
    limit: 6
  });

  assert.equal(repositoryCalls.productQuery.minPrice, 0);
  assert.equal(repositoryCalls.productQuery.maxPrice, 0);
});

test('regular catalog requests continue using the product-list cache', async () => {
  loadServiceWithFakes();

  await productService.getProductsClient({
    page: 1,
    limit: 6
  });

  assert.deepEqual(cacheCalls, { gets: 1, sets: 1 });
});
