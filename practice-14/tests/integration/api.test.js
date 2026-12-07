import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

async function withApi(options, run) {
  const running = await startServer(createApp(options));
  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

function json(value, method = 'POST') {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

test('health подтверждает БД и не раскрывает Express', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const { response, body } = await request(origin, '/api/health');
    assert.equal(response.status, 200);
    assert.equal(body.data.status, 'ok');
    assert.equal(body.data.database, 'connected');
    assert.ok(body.data.uptimeSeconds >= 0);
    assert.ok(body.data.memoryBytes > 0);
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

test('GET списка применяет четыре фильтра', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks?completed=false&priority=high&categoryId=2&q=%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D1%8C',
    );
    assert.equal(answer.response.status, 200);
    assert.deepEqual(
      answer.body.data.map((task) => task.id),
      [4],
    );
    assert.equal(answer.body.meta.total, 1);
  });
});

test('GET по id различает неверный, отсутствующий и существующий id', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal((await request(origin, '/api/tasks/0')).response.status, 400);
    assert.equal((await request(origin, '/api/tasks/999')).response.status, 404);
    const found = await request(origin, '/api/tasks/4');
    assert.equal(found.response.status, 200);
    assert.equal(found.body.data.title, 'Подготовить модель задач');
  });
});

test('POST → PATCH → DELETE сохраняет контракт', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const created = await request(
      origin,
      '/api/tasks',
      json({ title: '  Проверить тесты  ', priority: 'high', categoryId: 2 }),
    );
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.title, 'Проверить тесты');
    assert.equal(created.response.headers.get('location'), `/api/tasks/${created.body.data.id}`);

    const updated = await request(
      origin,
      `/api/tasks/${created.body.data.id}`,
      json({ completed: true }, 'PATCH'),
    );
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.completed, true);
    assert.equal(updated.body.data.title, 'Проверить тесты');

    const deleted = await request(origin, `/api/tasks/${created.body.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.response.status, 204);
    assert.equal(deleted.body, null);
  });
});

test('debug reset доступен только при явном включении', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal(
      (await request(origin, '/api/debug/reset', { method: 'POST' })).response.status,
      404,
    );
  });
  await withApi({ store: createFakeStore(), enableDebugReset: true }, async (origin) => {
    const answer = await request(origin, '/api/debug/reset', { method: 'POST' });
    assert.equal(answer.response.status, 200);
    assert.deepEqual(answer.body, { data: { reset: true, total: 3 } });
  });
});

test('валидация отклоняет неверный тип, категорию и неизвестное поле', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    for (const value of [
      { title: 'X', priority: 'high', categoryId: '2' },
      { title: 'X', priority: 'high', categoryId: 999 },
      { title: 'X', priority: 'high', categoryId: 2, role: 'admin' },
      { title: '   ', priority: 'high', categoryId: 2 },
    ]) {
      const answer = await request(origin, '/api/tasks', json(value));
      assert.equal(answer.response.status, 400);
      assert.equal(answer.body.error.code, 'VALIDATION_ERROR');
    }
    assert.equal((await request(origin, '/api/tasks')).body.meta.total, 3);
  });
});

test('парсер различает media type, пустое тело и сломанный JSON', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const media = await request(origin, '/api/tasks', { method: 'POST', body: '{}' });
    assert.equal(media.response.status, 415);
    const empty = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });
    assert.equal(empty.response.status, 400);
    assert.equal(empty.body.error.code, 'INVALID_JSON');
    const broken = await request(origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    assert.equal(broken.response.status, 400);
    assert.equal(broken.body.error.code, 'INVALID_JSON');
  });
});

test('неподдерживаемый метод сообщает Allow, OPTIONS использует CORS', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const put = await request(origin, '/api/tasks/4', { method: 'PUT' });
    assert.equal(put.response.status, 405);
    assert.equal(put.response.headers.get('allow'), 'GET, HEAD, PATCH, DELETE, OPTIONS');
    const options = await request(origin, '/api/tasks/4', { method: 'OPTIONS' });
    assert.equal(options.response.status, 204);
    assert.match(options.response.headers.get('access-control-allow-methods'), /PATCH/);
  });
});

test('коды PostgreSQL переводятся в безопасные ошибки API', async () => {
  const base = createFakeStore();
  await withApi(
    {
      store: {
        ...base,
        async createTask() {
          throw Object.assign(new Error('detail'), { code: '23503' });
        },
      },
    },
    async (origin) => {
      const answer = await request(
        origin,
        '/api/tasks',
        json({ title: 'X', priority: 'low', categoryId: 1 }),
      );
      assert.equal(answer.response.status, 400);
      assert.equal(answer.body.error.code, 'VALIDATION_ERROR');
      assert.doesNotMatch(JSON.stringify(answer.body), /"detail":"|23503/);
    },
  );
  await withApi(
    {
      store: {
        ...base,
        async ping() {
          throw Object.assign(new Error('socket'), { code: '08006' });
        },
      },
    },
    async (origin) => {
      const answer = await request(origin, '/api/health');
      assert.equal(answer.response.status, 503);
      assert.equal(answer.body.error.code, 'DATABASE_UNAVAILABLE');
    },
  );
});

test('PATCH возвращает 404 при удалении после проверки существования', async () => {
  const store = { ...createFakeStore(), updateTask: async () => null };
  await withApi({ store }, async (origin) => {
    const answer = await request(origin, '/api/tasks/4', json({ completed: true }, 'PATCH'));
    assert.equal(answer.response.status, 404);
    assert.equal(answer.body.error.code, 'TASK_NOT_FOUND');
  });
});

test('вариант 7: ответы 500 и 503 скрывают внутренние ошибки', async () => {
  for (const [code, status] of [
    ['XX000', 500],
    ['08006', 503],
  ]) {
    const store = {
      ...createFakeStore(),
      listTasks: async () => {
        throw Object.assign(new Error('internal diagnostic'), { code, detail: 'private detail' });
      },
    };
    await withApi({ store }, async (origin) => {
      const answer = await request(origin, '/api/tasks');
      assert.equal(answer.response.status, status);
      assert.doesNotMatch(
        JSON.stringify(answer.body),
        /internal diagnostic|private detail|XX000|08006/,
      );
    });
  }
});
