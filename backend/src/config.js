const path = require('node:path');

const BACKEND_ROOT = path.resolve(__dirname, '..');

try {
  process.loadEnvFile(path.join(BACKEND_ROOT, '.env'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error; // .env is optional
}

const DEVELOPMENT_DEFAULTS = {
  JWT_SECRET: 'development-only-secret',
  MANAGER_USERNAME: 'manager',
  MANAGER_PASSWORD: 'demo1234',
};

/** Reads a secret, and refuses to start production with a development default. */
function secret(name) {
  if (process.env[name]) return process.env[name];
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`${name} must be set when NODE_ENV=production`);
  }
  return DEVELOPMENT_DEFAULTS[name];
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  databaseFile: path.resolve(BACKEND_ROOT, process.env.DATABASE_FILE || './data/orders.db'),
  frontendDist: path.resolve(BACKEND_ROOT, '../frontend/dist'),
  timeZone: process.env.APP_TIMEZONE || 'Asia/Kuala_Lumpur',
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  jwtSecret: secret('JWT_SECRET'),
  jwtExpiresIn: '8h',
  manager: {
    username: secret('MANAGER_USERNAME'),
    password: secret('MANAGER_PASSWORD'),
  },
};
