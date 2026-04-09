const fs = require('fs');
const path = require('path');
const cassandra = require('cassandra-driver');
require('dotenv').config();

async function initDb() {
  const contactPoints = (process.env.CASSANDRA_CONTACT_POINTS || '127.0.0.1').split(',');
  const localDataCenter = process.env.CASSANDRA_LOCAL_DC || 'datacenter1';

  // Connect without keyspace first to create it
  const client = new cassandra.Client({
    contactPoints,
    localDataCenter,
    queryOptions: { prepare: false },
  });

  await client.connect();
  console.log('[InitDB] Connected to Cassandra');

  // Drop existing keyspace to ensure clean slate
  try {
    await client.execute('DROP KEYSPACE IF EXISTS elearning');
    console.log('[InitDB] ✓ Dropped existing keyspace');
  } catch (err) {
    console.log('[InitDB] Keyspace drop skipped:', err.message);
  }

  const schemaFile = path.join(__dirname, '../config/schema.cql');
  const schema = fs.readFileSync(schemaFile, 'utf8');

  // Split on semicolons, filter comments and blanks
  const statements = schema
    .replace(/--[^\n]*/g, '')  // Remove comments first
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  for (const stmt of statements) {
    console.log(`[InitDB] Executing: ${stmt.substring(0, 100)}...`);
    try {
      await client.execute(stmt);
      const preview = stmt.substring(0, 60).replace(/\n/g, ' ');
      console.log(`[InitDB] ✓ ${preview}...`);
    } catch (err) {
      // Skip "already exists" errors during re-runs
      if (!err.message.includes('already exist')) {
        console.error(`[InitDB] ✗ ${err.message}`);
      }
    }
  }

  await client.shutdown();
  console.log('[InitDB] Schema initialized successfully');
}

initDb().catch(console.error);
