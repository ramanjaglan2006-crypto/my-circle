const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProduction) {
    throw new Error('JWT_SECRET environment variable is required in production.');
  }
  // Ephemeral runtime secret for local development if .env has not been configured yet.
  jwtSecret = crypto.randomBytes(32).toString('hex');
  if (nodeEnv !== 'test') {
    console.warn('[config] JWT_SECRET is not set; using an ephemeral secret for this process.');
  }
}

const rawOrigins = process.env.CORS_ORIGIN || 'http://localhost:3000';
const corsOrigins = rawOrigins
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const port = Number.parseInt(process.env.PORT || '4000', 10);
const trustProxy = Number.parseInt(process.env.TRUST_PROXY || '0', 10);

module.exports = {
  nodeEnv,
  isProduction,
  port: Number.isNaN(port) ? 4000 : port,
  databaseUrl: process.env.DATABASE_URL || '',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  corsOrigins,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  trustProxy: Number.isNaN(trustProxy) ? 0 : trustProxy,
};
