import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 项目根目录 prompthub/ */
export const ROOT_DIR = path.resolve(__dirname, '../..');
export const SERVER_DIR = path.resolve(__dirname, '..');

// 加载根目录 .env（不存在时忽略，使用默认值）
dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const dbPathRaw = process.env.DB_PATH || 'server/data/prompthub.db';

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  jwtSecret: process.env.JWT_SECRET || 'prompthub-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbPath: path.isAbsolute(dbPathRaw) ? dbPathRaw : path.join(ROOT_DIR, dbPathRaw),
  logDir: path.join(SERVER_DIR, 'logs'),
  backupDir: path.join(SERVER_DIR, 'data', 'backups'),
  webDistDir: path.join(ROOT_DIR, 'web', 'dist'),
  admin: {
    username: process.env.ADMIN_USERNAME || 'admin',
    email: process.env.ADMIN_EMAIL || 'admin@prompthub.local',
    password: process.env.ADMIN_PASSWORD || 'admin123456',
  },
  demo: {
    username: process.env.DEMO_USERNAME || 'demo',
    email: process.env.DEMO_EMAIL || 'demo@prompthub.local',
    password: process.env.DEMO_PASSWORD || 'demo123456',
  },
};

export const isProd = config.nodeEnv === 'production';
