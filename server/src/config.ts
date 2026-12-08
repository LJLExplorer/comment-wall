import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');

function boolEnv(name: string, fallback = false): boolean {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  return raw === '1' || raw.toLowerCase() === 'true';
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  dbPath: process.env.DB_PATH ?? path.join(repoRoot, 'data', 'comment-wall.db'),
  webDist: path.join(repoRoot, 'server', 'public'),
  isProd: process.env.NODE_ENV === 'production',
  cookieSecure: boolEnv('COOKIE_SECURE', false),
  cookieName: 'cw_session',
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000,
  world: { width: 1740, height: 1010 },
  seedDemo: boolEnv('SEED_DEMO', true),
} as const;

export type AppConfig = typeof config;
