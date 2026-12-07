import express from 'express';
import { createHealthRouter } from './health.js';
import { requestLogger } from './logger.js';
import { createRouter } from './routes.js';
import { ApiError, errorHandler } from './errors.js';

export function createApp({
  store,
  enableDebugReset = false,
  corsOrigin = 'http://127.0.0.1:5173',
  releaseVersion = '0.0.0-local',
  logger,
} = {}) {
  if (!store) {
    throw new TypeError('Для приложения требуется хранилище.');
  }
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('case sensitive routing', true);
  if (logger) {
    app.use(requestLogger({ logger }));
  }
  app.use((req, res, next) => {
    if (corsOrigin === '*') {
      res.set('Access-Control-Allow-Origin', '*');
    } else {
      res.vary('Origin');
      if (req.get('Origin') === corsOrigin) {
        res.set('Access-Control-Allow-Origin', corsOrigin);
      }
    }
    res.set({
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Accept, Content-Type',
      'Access-Control-Expose-Headers': 'Location, X-Request-Id',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });
  app.use('/health', createHealthRouter({ store, releaseVersion }));
  app.use('/api', createRouter(store, { enableDebugReset }));
  app.use((req, res, next) => next(new ApiError(404, 'ROUTE_NOT_FOUND', 'Маршрут не найден.')));
  app.use(errorHandler);
  return app;
}
