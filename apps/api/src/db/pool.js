const { Pool } = require('pg');
const env = require('../config/env');

/**
 * Creates a database helper wrapping either a real pg.Pool or a compatible pool/client adapter.
 */
function createDb(customPool = null) {
  const pool =
    customPool ||
    new Pool({
      connectionString: env.databaseUrl || undefined,
      ssl: env.databaseSsl ? { rejectUnauthorized: false } : false,
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

  async function query(text, params = []) {
    return pool.query(text, params);
  }

  /**
   * Executes callback inside an ACID PostgreSQL transaction.
   */
  async function withTransaction(fn) {
    const client = await pool.connect();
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
    await pool.query('SELECT 1');
  }

  async function close() {
    if (typeof pool.end === 'function') {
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
