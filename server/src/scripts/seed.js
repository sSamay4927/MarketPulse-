/**
 * Database migration / seed script
 * Reads schema.sql and executes it against the database.
 * 
 * Usage: node src/scripts/seed.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function runMigration() {
  const schemaPath = path.join(__dirname, '../config/schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf-8');

  try {
    console.log('🔄 Running database migration...\n');
    await pool.query(sql);
    console.log('✅ Migration complete — tables created successfully');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
  } finally {
    await pool.end();
  }
}

runMigration();
