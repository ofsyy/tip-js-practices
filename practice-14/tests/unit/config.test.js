import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

test('readConfig читает полную корректную конфигурацию', () => {
  const config = readConfig({
    API_PORT: '5513',
    DATABASE_URL: 'postgresql://user:password@127.0.0.1:5432/test',
    ENABLE_DEBUG_RESET: 'true',
  });
  assert.deepEqual(config, {
    host: '127.0.0.1',
    environment: 'development',
    logLevel: 'info',
    releaseVersion: '0.0.0-local',
    corsOrigin: 'http://127.0.0.1:5173',
    port: 5513,
    connectionString: 'postgresql://user:password@127.0.0.1:5432/test',
    enableDebugReset: true,
  });
});

test('readConfig использует безопасные значения по умолчанию', () => {
  const config = readConfig({ DATABASE_URL: 'postgresql://example' });
  assert.equal(config.port, 5505);
  assert.equal(config.enableDebugReset, false);
});

test('отсутствующая и пустая строка подключения', () => {
  for (const DATABASE_URL of [undefined, '   ']) {
    assert.throws(() => readConfig({ DATABASE_URL }), /DATABASE_URL/);
  }
});
test('отклоняет неверные порты', () => {
  for (const API_PORT of ['1023', '65536', 'abc']) {
    assert.throws(() => readConfig({ DATABASE_URL: 'postgresql://example', API_PORT }), /API_PORT/);
  }
});
test('отклоняет неизвестный флаг reset', () => {
  assert.throws(
    () => readConfig({ DATABASE_URL: 'postgresql://example', ENABLE_DEBUG_RESET: 'yes' }),
    /ENABLE_DEBUG_RESET/,
  );
});
