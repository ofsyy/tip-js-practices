import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

function fixture() {
  const calls = [];
  let finish;
  const server = {
    close(callback) {
      calls.push('close');
      finish = callback;
    },
  };
  const pool = {
    async end() {
      calls.push('end');
    },
  };
  const logger = { info: (event) => calls.push(event), error: (event) => calls.push(event) };
  return { calls, server, pool, logger, finish: (error) => finish(error) };
}
test('shutdown ждёт HTTP-запросы, закрывает пул и пишет лог', async () => {
  const env = fixture();
  const promise = createShutdown(env)('SIGTERM');
  assert.deepEqual(env.calls, ['close']);
  env.finish();
  await promise;
  assert.deepEqual(env.calls, ['close', 'end', 'shutdown_complete']);
});
test('повторный shutdown возвращает тот же promise', async () => {
  const env = fixture();
  const shutdown = createShutdown(env);
  const first = shutdown('SIGTERM');
  assert.equal(shutdown('SIGINT'), first);
  env.finish();
  await first;
  assert.equal(env.calls.filter((action) => action === 'end').length, 1);
});
test('shutdown отклоняется по таймауту', async () => {
  const env = fixture();
  await assert.rejects(createShutdown({ ...env, timeoutMs: 10 })('SIGTERM'), /timeout/);
  assert.deepEqual(env.calls, ['close', 'shutdown_failed']);
  env.finish();
});
test('ошибка закрытия HTTP не оставляет пул открытым', async () => {
  const env = fixture();
  const promise = createShutdown(env)('SIGTERM');
  env.finish(new Error('close failed'));
  await assert.rejects(promise, /close failed/);
  assert.deepEqual(env.calls, ['close', 'end', 'shutdown_failed']);
});
