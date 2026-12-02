const fs = require('fs');
const path = require('path');
const { createDb } = require('./pool');
const env = require('../config/env');

async function migrate() {
  if (!env.databaseUrl) {
    console.error('DATABASE_URL is required to run migrations.');
    process.exit(1);
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const db = createDb();

  try {
    await db.query(sql);
    console.log('Database schema applied successfully.');
  } finally {
    await db.close();
  }
}

migrate().catch((err) => {
  console.error('Failed to apply database schema:', err.message);
  process.exit(1);
});
