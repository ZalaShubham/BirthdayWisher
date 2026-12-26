import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/birthdaywisher'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  SCHEDULER_INTERVAL_MS: z.coerce.number().int().positive().default(60000),
});

export const env = envSchema.parse(process.env);
