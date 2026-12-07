import { randomUUID } from 'node:crypto';

const levels = ['debug', 'info', 'warn', 'error'];
const sensitiveKeys = new Set(['password', 'authorization', 'cookie', 'connectionstring']);

function redact(value) {
  if (Array.isArray(value)) {
    return value.map(redact);
  }
  if (!value || typeof value !== 'object') {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      sensitiveKeys.has(key.toLowerCase()) ? '[REDACTED]' : redact(child),
    ]),
  );
}

export function createLogger({
  level = 'info',
  output = process.stdout,
  clock = () => new Date(),
} = {}) {
  const threshold = levels.indexOf(level);
  return Object.fromEntries(
    levels.map((name, index) => [
      name,
      (event, fields = {}) => {
        if (index < threshold) {
          return;
        }
        const entry = { ...redact(fields), timestamp: clock().toISOString(), level: name, event };
        output.write(JSON.stringify(entry) + '\n');
      },
    ]),
  );
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
}) {
  return (req, res, next) => {
    const requestId = createRequestId();
    const started = clock();
    res.set('X-Request-Id', requestId);
    res.once('finish', () => {
      logger.info('http_request', {
        requestId,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        durationMs: clock() - started,
      });
    });
    next();
  };
}
