const { Pool } = require('pg');
const env = require('../config/env');

/**
 * Creates a database helper wrapping either a real pg.Pool or a compatible pool/client adapter.
 */
function createDb(customPool = null) {
  const hasConnectionString = Boolean(env.databaseUrl);
  const pool =
    customPool ||
    (hasConnectionString
      ? new Pool({
          connectionString: env.databaseUrl,
          ssl: env.databaseSsl ? { rejectUnauthorized: false } : false,
          max: env.isVercel ? 5 : 15,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 8000,
        })
      : null);

  function ensurePool() {
    if (!pool) {
      const err = new Error('DATABASE_URL is not configured.');
      err.code = 'DATABASE_NOT_CONFIGURED';
      throw err;
    }
    return pool;
  }

  async function query(text, params = []) {
    return ensurePool().query(text, params);
  }

  /**
   * Executes callback inside an ACID PostgreSQL transaction.
   */
  async function withTransaction(fn) {
    const client = await ensurePool().connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (_rollbackErr) {
        // Ignore rollback failure when connection already closed
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async function healthCheck() {
    await ensurePool().query('SELECT 1');
  }

  async function close() {
    if (pool && typeof pool.end === 'function') {
      await pool.end();
    }
  }

  return {
    pool,
    query,
    withTransaction,
    healthCheck,
    close,
  };
}

module.exports = { createDb };
