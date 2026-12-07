import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { startServer, request } from '../support/http.js';
import { createPool } from '../../src/db.js';
import { createPostgresStore } from '../../src/store.js';

test('CRUD работает на отдельной учебной базе PostgreSQL', async () => {
  const connectionString = process.env.DATABASE_URL?.trim();
  assert.ok(connectionString, 'Для test:db требуется локальный DATABASE_URL.');

  const pool = createPool(connectionString);
  const store = createPostgresStore(pool);
  try {
    assert.equal(await store.ping(), true);
    await store.reset();
    assert.equal((await store.listTasks()).length, 12);

    const created = await store.createTask({
      title: 'Проверка качества',
      priority: 'high',
      categoryId: 2,
    });
    assert.ok(created.id > 34);
    assert.deepEqual(await store.getTask(created.id), created);

    const updated = await store.updateTask(created.id, { completed: true });
    assert.equal(updated.completed, true);
    assert.equal(await store.deleteTask(created.id), true);
    assert.equal(await store.getTask(created.id), null);
  } finally {
    try {
      await store.reset();
    } finally {
      await pool.end();
    }
  }
});

test('HTTP POST записывает задачу в PostgreSQL, PATCH меняет строку', async () => {
  const connectionString = process.env.DATABASE_URL?.trim();
  assert.ok(connectionString, 'Для test:db требуется локальный DATABASE_URL.');
  const pool = createPool(connectionString);
  const store = createPostgresStore(pool);
  let running;
  let taskId;
  try {
    running = await startServer(createApp({ store }));
    const payload = { title: 'Сквозная проверка', priority: 'high', categoryId: 2 };
    const created = await request(running.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(created.response.status, 201);
    taskId = created.body.data.id;
    const sql =
      'SELECT title, priority, category_id AS "categoryId", completed FROM public.tasks WHERE id = $1';
    const before = await pool.query(sql, [taskId]);
    assert.deepEqual(before.rows[0], { ...payload, completed: false });

    const patched = await request(running.origin, '/api/tasks/' + taskId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(patched.response.status, 200);
    const after = await pool.query(sql, [taskId]);
    assert.deepEqual(after.rows[0], { ...payload, completed: true });
  } finally {
    try {
      if (running) {
        await running.close();
      }
      if (taskId) {
        await store.deleteTask(taskId);
      }
    } finally {
      await pool.end();
    }
  }
});
