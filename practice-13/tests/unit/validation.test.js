import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../../src/errors.js';
import { validateTaskInput } from '../../src/task-validation.js';
import { parseFilters, parsePositiveId } from '../../src/validation.js';

const categories = new Set([1, 2, 3]);

test('parsePositiveId принимает диапазон integer PostgreSQL', () => {
  assert.equal(parsePositiveId('1'), 1);
  assert.equal(parsePositiveId('2147483647'), 2147483647);
});

test('parsePositiveId отклоняет неоднозначные и недопустимые значения', () => {
  for (const value of ['0', '-1', '+1', '01', '1.0', ' 1', '2147483648', 'abc']) {
    assert.equal(parsePositiveId(value), null, value);
  }
});

test('parseFilters разбирает полный набор фильтров', () => {
  const params = new URLSearchParams({
    completed: 'false',
    priority: 'high',
    categoryId: '2',
    q: '  ПРОВЕР  ',
  });
  assert.deepEqual(parseFilters(params), {
    completed: false,
    priority: 'high',
    categoryId: 2,
    q: 'ПРОВЕР',
  });
});

test('parseFilters возвращает нейтральные значения без query', () => {
  assert.deepEqual(parseFilters(new URLSearchParams()), {
    completed: null,
    priority: null,
    categoryId: null,
    q: '',
  });
});

test('parseFilters отклоняет неизвестный и повторённый параметр', () => {
  assert.throws(
    () => parseFilters(new URLSearchParams('page=1')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
  assert.throws(
    () => parseFilters(new URLSearchParams('q=a&q=b')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
});

test('validateTaskInput нормализует POST без изменения исходного объекта', () => {
  const source = { title: '  Новая задача  ', priority: 'medium', categoryId: 2 };
  const result = validateTaskInput(source, { categoryIds: categories });
  assert.deepEqual(result, { title: 'Новая задача', priority: 'medium', categoryId: 2 });
  assert.equal(source.title, '  Новая задача  ');
  assert.notEqual(result, source);
});

test('validateTaskInput сохраняет false при частичном обновлении', () => {
  assert.deepEqual(
    validateTaskInput({ completed: false }, { partial: true, categoryIds: categories }),
    { completed: false },
  );
});

const verifyInvalid = (body, partial, fields) => {
  assert.throws(
    () => validateTaskInput(body, { partial, categoryIds: categories }),
    (error) => {
      assert.equal(error.code, 'VALIDATION_ERROR');
      for (const field of fields) {
        assert.ok(Object.hasOwn(error.details, field));
      }
      return true;
    },
  );
};
test('тело задачи должно быть объектом', () => {
  for (const body of [null, [], 'X']) {
    verifyInvalid(body, false, []);
  }
});
test('POST проверяет обязательные и неизвестные поля', () => {
  verifyInvalid({ extra: true }, false, ['extra', 'title', 'priority', 'categoryId']);
});
test('PATCH проверяет наличие полей и категорию', () => {
  verifyInvalid({}, true, ['body']);
  verifyInvalid({ categoryId: 999 }, true, ['categoryId']);
});
test('границы title и типы priority и completed', () => {
  for (const title of ['', ' ', 'а'.repeat(101), 5]) {
    verifyInvalid({ title }, true, ['title']);
  }
  assert.equal(
    validateTaskInput({ title: 'а'.repeat(100) }, { partial: true, categoryIds: categories }).title
      .length,
    100,
  );
  verifyInvalid({ priority: 'urgent', completed: 'false' }, true, ['priority', 'completed']);
});
