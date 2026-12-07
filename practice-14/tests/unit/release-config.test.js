import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const config = (env = {}) => readConfig({ DATABASE_URL: 'postgresql://example', ...env });

test('API_HOST проверяется и передаётся в конфигурацию', () => {
  assert.equal(config({ API_HOST: '0.0.0.0' }).host, '0.0.0.0');
  assert.throws(() => config({ API_HOST: ' ' }), /API_HOST/);
});
test('безопасные настройки по умолчанию', () => {
  const actual = config();
  assert.equal(actual.host, '127.0.0.1');
  assert.equal(actual.environment, 'development');
  assert.equal(actual.logLevel, 'info');
  assert.equal(actual.releaseVersion, '0.0.0-local');
});
test('отклоняются неизвестные параметры релиза', () => {
  for (const [key, value] of [
    ['NODE_ENV', 'other'],
    ['LOG_LEVEL', 'verbose'],
    ['RELEASE_VERSION', 'a b'],
  ]) {
    assert.throws(() => config({ [key]: value }), new RegExp(key));
  }
});
test('production запрещает отладочный reset', () => {
  assert.throws(
    () => config({ NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'true' }),
    /ENABLE_DEBUG_RESET/,
  );
});
test('вариант 7: разрешается точный origin, wildcard запрещён в production', () => {
  assert.equal(
    config({ NODE_ENV: 'production', CORS_ORIGIN: 'https://localhost:4000' }).corsOrigin,
    'https://localhost:4000',
  );
  assert.throws(() => config({ NODE_ENV: 'production', CORS_ORIGIN: '*' }), /CORS_ORIGIN/);
  assert.throws(() => config({ CORS_ORIGIN: 'https://localhost/path' }), /CORS_ORIGIN/);
  assert.equal(config({ CORS_ORIGIN: '*' }).corsOrigin, '*');
});
