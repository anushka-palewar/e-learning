const cassandra = require('cassandra-driver');
require('dotenv').config();

const contactPoints = (process.env.CASSANDRA_CONTACT_POINTS || '127.0.0.1').split(',');
const localDataCenter = process.env.CASSANDRA_LOCAL_DC || 'datacenter1';
const keyspace = process.env.CASSANDRA_KEYSPACE || 'elearning';

// Single client instance (connection pooling built-in)
const client = new cassandra.Client({
  contactPoints,
  localDataCenter,
  keyspace,
  policies: {
    retry: new cassandra.policies.retry.RetryPolicy(),
    reconnection: new cassandra.policies.reconnection.ExponentialReconnectionPolicy(1000, 30000),
  },
  socketOptions: { connectTimeout: 10000 },
  queryOptions: {
    consistency: cassandra.types.consistencies.localQuorum,
    prepare: true,
  },
});

client.on('log', (level, className, message) => {
  if (level === 'error') console.error(`[Cassandra] ${message}`);
});

async function connect() {
  try {
    await client.connect();
    console.log(`[Cassandra] Connected → keyspace: ${keyspace}`);
  } catch (err) {
    console.error('[Cassandra] Connection failed:', err.message);
    process.exit(1);
  }
}

module.exports = { client, connect, types: cassandra.types };
