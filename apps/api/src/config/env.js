const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isVercel = process.env.VERCEL === '1';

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
const originSet = new Set(
  rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);

if (process.env.VERCEL_URL) {
  originSet.add(`https://${process.env.VERCEL_URL}`);
}
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  originSet.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}

const corsOrigins = Array.from(originSet);

const databaseUrl = process.env.DATABASE_URL || '';
const explicitSsl = process.env.DATABASE_SSL;
const inferredRemoteSsl =
  explicitSsl !== 'false' &&
  (databaseUrl.includes('supabase.co') ||
    databaseUrl.includes('supabase.com') ||
    databaseUrl.includes('neon.tech') ||
    databaseUrl.includes('sslmode=require'));
const databaseSsl = explicitSsl === 'true' || inferredRemoteSsl;

const port = Number.parseInt(process.env.PORT || '4000', 10);
const defaultTrustProxy = isVercel ? '1' : '0';
const trustProxy = Number.parseInt(process.env.TRUST_PROXY || defaultTrustProxy, 10);

module.exports = {
  nodeEnv,
  isProduction,
  isVercel,
  port: Number.isNaN(port) ? 4000 : port,
  databaseUrl,
  databaseSsl,
  corsOrigins,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  trustProxy: Number.isNaN(trustProxy) ? 0 : trustProxy,
};
