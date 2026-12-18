import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

/** 全局唯一的 SQLite 连接（node:sqlite 内置驱动，无需编译原生模块） */
export const db = new DatabaseSync(config.dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

/** 建表脚本：所有表都有主键、外键与常用索引 */
export const SCHEMA_SQL = `
-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,
  nickname      TEXT    NOT NULL,
  role          TEXT    NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  status        INTEGER NOT NULL DEFAULT 1 CHECK (status IN (0, 1)),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 分类表
CREATE TABLE IF NOT EXISTS categories (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT    NOT NULL UNIQUE,
  icon  TEXT    NOT NULL DEFAULT '',
  sort  INTEGER NOT NULL DEFAULT 0
);

-- 提示词表（核心业务表）
CREATE TABLE IF NOT EXISTS prompts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  title       TEXT    NOT NULL,
  description TEXT    NOT NULL DEFAULT '',
  content     TEXT    NOT NULL,
  tags        TEXT    NOT NULL DEFAULT '',
  model       TEXT    NOT NULL DEFAULT '通用',
  visibility  TEXT    NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  status      TEXT    NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  views       INTEGER NOT NULL DEFAULT 0,
  likes       INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 收藏表（用户 - 提示词 多对多）
CREATE TABLE IF NOT EXISTS favorites (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prompt_id  INTEGER NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  PRIMARY KEY (user_id, prompt_id)
);

-- 点赞表（用户 - 提示词 多对多）
CREATE TABLE IF NOT EXISTS likes (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prompt_id  INTEGER NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  PRIMARY KEY (user_id, prompt_id)
);

-- 常用索引
CREATE INDEX IF NOT EXISTS idx_prompts_visibility ON prompts(visibility, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_prompts_category   ON prompts(category_id);
CREATE INDEX IF NOT EXISTS idx_prompts_user       ON prompts(user_id);
CREATE INDEX IF NOT EXISTS idx_prompts_likes      ON prompts(likes DESC);
CREATE INDEX IF NOT EXISTS idx_favorites_prompt   ON favorites(prompt_id);
CREATE INDEX IF NOT EXISTS idx_likes_prompt       ON likes(prompt_id);
CREATE INDEX IF NOT EXISTS idx_users_status       ON users(status);
`;

export function initSchema() {
  db.exec(SCHEMA_SQL);
}

/** 首次启动自动写入分类 + 演示账号 + 演示提示词 */
export async function ensureSeed() {
  initSchema();

  const catCount = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
  if (catCount === 0) {
    const insertCat = db.prepare('INSERT INTO categories (name, icon, sort) VALUES (?, ?, ?)');
    const cats = [
      ['写作创作', '✍️', 1],
      ['编程开发', '💻', 2],
      ['学习备考', '📚', 3],
      ['办公效率', '📊', 4],
      ['求职面试', '💼', 5],
      ['生活灵感', '🌱', 6],
    ];
    for (const c of cats) insertCat.run(...c);
  }

  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount === 0) {
    const { seedDatabase } = await import('./seed.js');
    await seedDatabase({ withPrompts: true });
  }
}
