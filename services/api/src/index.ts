import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectRedis, disconnectRedis } from './config/redis.js';

async function bootstrap() {
  try {
    await connectDatabase();
  } catch (err) {
    logger.warn({ err }, 'Starting API without active MongoDB connection (check MONGODB_URI)');
  }

  try {
    await connectRedis();
  } catch (err) {
    logger.warn({ err }, 'Starting API without active Redis connection (check REDIS_URL)');
  }

  const app = createApp();
  const server = app.listen(env.API_PORT, env.API_HOST, () => {
    logger.info(`BirthdayWisher API listening on http://${env.API_HOST}:${env.API_PORT}`);
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down API server');
    server.close(async () => {
      await Promise.allSettled([disconnectDatabase(), disconnectRedis()]);
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
