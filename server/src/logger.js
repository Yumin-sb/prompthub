import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

/** 写一条日志：同时输出到控制台与 server/logs/app-YYYY-MM-DD.log */
export function log(level, message) {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const time = now.toTimeString().slice(0, 8);
  const line = `[${date} ${time}] [${level}] ${message}`;
  if (level === 'ERROR') console.error(line);
  else console.log(line);
  try {
    ensureDir(config.logDir);
    fs.appendFileSync(path.join(config.logDir, `app-${date}.log`), line + '\n', 'utf8');
  } catch {
    /* 日志写入失败不影响主流程 */
  }
}

/** 请求日志中间件：记录方法、路径、状态码、耗时、来源 IP */
export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '-').toString().split(',')[0].trim();
    log('INFO', `${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms ip=${ip}`);
  });
  next();
}
