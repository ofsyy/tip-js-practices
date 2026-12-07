import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createShutdown } from './lifecycle.js';
import { createLogger } from './logger.js';
import { createPostgresStore } from './store.js';

let logger = createLogger();
let pool;
try {
  const config = readConfig();
  logger = createLogger({ level: config.logLevel });
  pool = createPool(config.connectionString, () => logger.error('idle_database_error'));
  const store = createPostgresStore(pool);
  const app = createApp({ ...config, store, logger });
  const server = app.listen(config.port, config.host, () => {
    logger.info('server_started', {
      host: config.host,
      port: config.port,
      version: config.releaseVersion,
    });
  });
  server.once('error', async (error) => {
    logger.error('server_error', { code: error.code });
    process.exitCode = 1;
    await pool.end().catch(() => logger.error('database_close_failed'));
  });
  const shutdown = createShutdown({ server, pool, logger });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      shutdown(signal).then(
        () => {
          process.exitCode = 0;
        },
        () => {
          process.exitCode = 1;
          server.closeAllConnections();
          process.exit(1);
        },
      );
    });
  }
} catch {
  logger.error('startup_failed');
  if (pool) {
    await pool.end().catch(() => logger.error('database_close_failed'));
  }
  process.exitCode = 1;
}
