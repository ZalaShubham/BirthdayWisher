import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

let redisClient: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 200, 2000);
      },
    });
    redisClient.on('error', (err) => {
      logger.warn({ err: err.message }, 'Redis connection error');
    });
  }
  return redisClient;
}

export async function connectRedis(): Promise<void> {
  const client = getRedisClient();
  if (client.status === 'wait') {
    await client.connect();
  }
  await client.ping();
  logger.info('Connected to Redis');
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient && redisClient.status !== 'end') {
    await redisClient.quit();
    logger.info('Disconnected from Redis');
  }
}

export function getRedisStatus(): 'connected' | 'disconnected' {
  return redisClient?.status === 'ready' ? 'connected' : 'disconnected';
}
