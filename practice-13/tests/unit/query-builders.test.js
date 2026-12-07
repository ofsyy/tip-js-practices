import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildListTasksQuery,
  buildUpdateTaskQuery,
  escapeLikePattern,
} from '../../src/query-builders.js';

const compact = (value) => value.replace(/\s+/g, ' ').trim();
const empty = { completed: null, priority: null, categoryId: null, q: '' };

test('escapeLikePattern не изменяет обычный текст', () => {
  assert.equal(escapeLikePattern('обычный текст'), 'обычный текст');
});

test('SELECT без фильтров не содержит WHERE и имеет порядок', () => {
  const query = buildListTasksQuery(empty);
  assert.deepEqual(query.values, []);
  assert.doesNotMatch(query.text, /\bWHERE\b/i);
  assert.match(compact(query.text), /FROM public\.tasks ORDER BY id$/i);
});

test('SELECT нумерует все параметры в фиксированном порядке', () => {
  const query = buildListTasksQuery({
    completed: false,
    priority: 'high',
    categoryId: 2,
    q: 'api',
  });
  assert.deepEqual(query.values, [false, 'high', 2, '%api%']);
  assert.match(compact(query.text), /completed = \$1.*priority = \$2.*category_id = \$3/i);
  assert.match(compact(query.text), /title ILIKE \$4 ESCAPE '\\'/i);
});

test('UPDATE использует фиксированный порядок независимо от JSON', () => {
  const query = buildUpdateTaskQuery(34, {
    categoryId: 3,
    priority: 'low',
    title: 'Готово',
  });
  assert.deepEqual(query.values, ['Готово', 'low', 3, 34]);
  assert.match(
    compact(query.text),
    /SET title = \$1, priority = \$2, category_id = \$3 WHERE id = \$4/i,
  );
});

test('escapeLikePattern сохраняет буквальный смысл специальных символов', () => {
  assert.equal(escapeLikePattern('50%_готово\\да'), '50\\%\\_готово\\\\да');
});

test('все фильтры используют последовательные параметры', () => {
  const filters = { completed: false, priority: 'high', categoryId: 2, q: '50%_ПРОВЕР\\' };
  const query = buildListTasksQuery(filters);
  const sql = compact(query.text);
  assert.deepEqual(query.values, [false, 'high', 2, '%50\\%\\_ПРОВЕР\\\\%']);
  assert.match(sql, /completed\s*=\s*\$1/i);
  assert.match(sql, /priority\s*=\s*\$2/i);
  assert.match(sql, /category_id\s*=\s*\$3/i);
  assert.match(sql, /title\s+ILIKE\s+\$4\s+ESCAPE\s+'\\'/i);
  assert.doesNotMatch(sql, /50%|ПРОВЕР/);
  assert.match(sql, /ORDER BY id$/i);
});

test('UPDATE одного boolean-поля не теряет false', () => {
  const query = buildUpdateTaskQuery(4, { completed: false });
  assert.deepEqual(query.values, [false, 4]);
  assert.match(compact(query.text), /SET completed = \$1 WHERE id = \$2/i);
});

test('UPDATE отклоняет пустой или неизвестный набор изменений', () => {
  assert.throws(() => buildUpdateTaskQuery(1, {}), /измен|пол/i);
  assert.throws(() => buildUpdateTaskQuery(1, { role: 'admin' }), /неизвест|пол/i);
});
