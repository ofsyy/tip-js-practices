import assert from 'node:assert/strict';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import { createLogger, requestLogger } from '../../src/logger.js';

function fixture(level) {
  const lines = [];
  const logger = createLogger({
    level,
    output: { write: (line) => lines.push(line) },
    clock: () => new Date(0),
  });
  return { logger, lines };
}
test('одна запись и завершающий перевод строки', () => {
  const { logger, lines } = fixture();
  logger.info('start');
  assert.equal(lines.length, 1);
  assert.ok(lines[0].endsWith('\n'));
  assert.deepEqual(JSON.parse(lines[0]), {
    event: 'start',
    level: 'info',
    timestamp: new Date(0).toISOString(),
  });
});
test('уровни фильтруются', () => {
  const { logger, lines } = fixture('warn');
  logger.debug('debug');
  logger.info('info');
  logger.warn('warn');
  logger.error('error');
  assert.deepEqual(
    lines.map((line) => JSON.parse(line).level),
    ['warn', 'error'],
  );
});
test('секреты скрываются во вложенных полях и массивах', () => {
  const { logger, lines } = fixture();
  logger.info('test', {
    Password: 'hidden',
    nested: [{ AUTHORIZATION: 'hidden', cookie: 'hidden', connectionString: 'hidden' }],
  });
  const record = JSON.parse(lines[0]);
  assert.equal(record.Password, '[REDACTED]');
  assert.deepEqual(record.nested, [
    { AUTHORIZATION: '[REDACTED]', cookie: '[REDACTED]', connectionString: '[REDACTED]' },
  ]);
});
test('request id, путь, HTTP-статус и время фиксируются после ответа', () => {
  const { logger, lines } = fixture();
  const res = new EventEmitter();
  const headers = {};
  res.set = (name, value) => {
    headers[name] = value;
  };
  const times = [10, 14.2];
  const middleware = requestLogger({
    logger,
    createRequestId: () => 'req-1',
    clock: () => times.shift(),
  });
  middleware({ method: 'GET', originalUrl: '/api/tasks?q=term' }, res, () => {
    assert.equal(headers['X-Request-Id'], 'req-1');
    assert.equal(lines.length, 0);
    res.statusCode = 200;
    res.emit('finish');
  });
  const record = JSON.parse(lines[0]);
  assert.equal(record.requestId, 'req-1');
  assert.equal(record.method, 'GET');
  assert.equal(record.path, '/api/tasks');
  assert.equal(record.status, 200);
  assert.ok(Math.abs(record.durationMs - 4.2) < 0.001);
});
