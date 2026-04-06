import { createClient } from 'redis';

const REDIS_URL = process.env.REDIS_URL;
const REDIS_HOST = process.env.REDIS_HOST || '127.0.0.1';
const REDIS_PORT = process.env.REDIS_PORT || 6379;
const REDIS_PASSWORD = process.env.REDIS_PASSWORD;

let client;

if (REDIS_URL) {
  // Upstash Redis requires TLS
  const requiresTLS = REDIS_URL.includes('upstash.io') || REDIS_URL.startsWith('rediss://');

  client = createClient({
    url: REDIS_URL,
    socket: {
      tls: requiresTLS,
      reconnectStrategy: (retries) => {
        // Limit reconnection attempts
        if (retries > 10) {
          console.log('⚠️  Redis: Max reconnection attempts reached, stopping...');
          return false; // Stop reconnecting after 10 attempts
        }
        return Math.min(retries * 100, 3000);
      }
    }
  });
} else {
  const options = {
    socket: {
      host: REDIS_HOST,
      port: Number(REDIS_PORT),
      reconnectStrategy: (retries) => {
        if (retries > 10) return false;
        return Math.min(retries * 100, 3000);
      }
    }
  };
  if (REDIS_PASSWORD) options.password = REDIS_PASSWORD;
  client = createClient(options);
}

let isConnected = false;
let connectionAttempts = 0;
const MAX_CONNECTION_ATTEMPTS = 3;

client.on('error', (err) => {
  console.error('❌ Redis Client Error:', err.message);
  isConnected = false;
});

client.on('connect', () => {
  console.log('🔄 Redis connecting...');
});

client.on('ready', () => {
  console.log('✅ Redis ready');
  isConnected = true;
  connectionAttempts = 0;
});

client.on('end', () => {
  console.log('⚠️  Redis connection closed');
  isConnected = false;
});

async function connectSafe() {
  if (connectionAttempts >= MAX_CONNECTION_ATTEMPTS) {
    console.log('⚠️  Redis: Max connection attempts reached, Redis will be disabled');
    return;
  }

  try {
    connectionAttempts++;
    if (!client.isOpen) {
      await client.connect();
    }
  } catch (err) {
    console.error(`⚠️  Failed to connect to Redis (attempt ${connectionAttempts}/${MAX_CONNECTION_ATTEMPTS}):`, err.message);
    if (connectionAttempts >= MAX_CONNECTION_ATTEMPTS) {
      console.log('⚠️  Redis is disabled - application will continue without caching');
    }
  }
}

connectSafe();

export async function getRedisClient() {
  // Return null if Redis is not connected instead of crashing
  if (!isConnected || !client.isOpen) {
    return null;
  }
  return client;
}

export default client;
