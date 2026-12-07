function parsePort(raw) {
  if (!/^\d+$/.test(raw)) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  return port;
}

function parseBoolean(raw, name) {
  if (raw === undefined) {
    return false;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new Error(`${name} должен быть true или false.`);
}

export function readConfig(env = process.env) {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('Не задан DATABASE_URL. Создайте .env по образцу .env.example.');
  }
  const host = env.API_HOST ?? '127.0.0.1';
  const environment = env.NODE_ENV ?? 'development';
  const logLevel = env.LOG_LEVEL ?? 'info';
  const releaseVersion = env.RELEASE_VERSION ?? '0.0.0-local';
  const enableDebugReset = parseBoolean(env.ENABLE_DEBUG_RESET, 'ENABLE_DEBUG_RESET');
  const corsOrigin = env.CORS_ORIGIN ?? 'http://127.0.0.1:5173';

  if (!/^\S{1,255}$/.test(host)) {
    throw new Error('Некорректный API_HOST.');
  }
  if (!['development', 'test', 'production'].includes(environment)) {
    throw new Error('Некорректный NODE_ENV.');
  }
  if (!['debug', 'info', 'warn', 'error'].includes(logLevel)) {
    throw new Error('Некорректный LOG_LEVEL.');
  }
  if (!/^[a-zA-Z0-9._-]{1,64}$/.test(releaseVersion)) {
    throw new Error('Некорректный RELEASE_VERSION.');
  }
  if (environment === 'production' && enableDebugReset) {
    throw new Error('ENABLE_DEBUG_RESET запрещён в production.');
  }
  if (corsOrigin === '*') {
    if (environment === 'production') {
      throw new Error('CORS_ORIGIN=* запрещён в production.');
    }
  } else {
    const origin = URL.parse(corsOrigin);
    if (!origin || !['http:', 'https:'].includes(origin.protocol) || origin.origin !== corsOrigin) {
      throw new Error('CORS_ORIGIN должен содержать один HTTP origin без пути.');
    }
  }

  return {
    host,
    environment,
    logLevel,
    releaseVersion,
    corsOrigin,
    enableDebugReset,
    port: parsePort(env.API_PORT ?? '5505'),
    connectionString,
  };
}
