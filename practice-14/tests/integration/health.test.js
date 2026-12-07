import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { request, startServer } from '../support/http.js';
import { createFakeStore } from '../support/fake-store.js';

async function withApp(options, verify) {
  const server = await startServer(createApp({ releaseVersion: '1.0.0', ...options }));
  try {
    await verify(server.origin);
  } finally {
    await server.close();
  }
}

test('liveness не обращается к PostgreSQL', async () => {
  let calls = 0;
  const unavailable = new Proxy(
    {},
    {
      get() {
        calls++;
        throw new Error('database offline');
      },
    },
  );
  await withApp({ store: unavailable }, async (origin) => {
    const { response, body } = await request(origin, '/health/live');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ok' });
    assert.equal(calls, 0);
  });
});
test('readiness возвращает версию при доступной БД', async () => {
  await withApp({ store: { ping: async () => true } }, async (origin) => {
    const { response, body } = await request(origin, '/health/ready');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ready', version: '1.0.0' });
  });
});
test('readiness возвращает безопасный 503 при недоступной БД', async () => {
  for (const ping of [
    async () => false,
    async () => {
      throw new Error('internal diagnostic');
    },
  ]) {
    await withApp({ store: { ping } }, async (origin) => {
      const { response, body } = await request(origin, '/health/ready');
      assert.equal(response.status, 503);
      assert.deepEqual(body, { status: 'not_ready', version: '1.0.0' });
    });
  }
});
test('CORS отдаёт заголовок только разрешённому origin', async () => {
  const corsOrigin = 'http://127.0.0.1:5173';
  await withApp({ store: createFakeStore(), corsOrigin }, async (origin) => {
    for (const [source, expected] of [
      [corsOrigin, corsOrigin],
      ['http://127.0.0.1:6000', null],
    ]) {
      const { response } = await request(origin, '/api/tasks', {
        method: 'OPTIONS',
        headers: { Origin: source },
      });
      assert.equal(response.status, 204);
      assert.equal(response.headers.get('access-control-allow-origin'), expected);
      assert.match(response.headers.get('vary'), /Origin/);
    }
  });
});
