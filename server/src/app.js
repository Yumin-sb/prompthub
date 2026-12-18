import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { ensureSeed } from './db.js';
import { log, requestLogger } from './logger.js';
import authRoutes from './routes/auth.js';
import metaRoutes from './routes/meta.js';
import promptRoutes from './routes/prompts.js';
import adminRoutes from './routes/admin.js';

await ensureSeed();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(cors());
app.use(express.json({ limit: '200kb' }));
app.use(requestLogger);

// 认证接口限流，防止暴力尝试密码
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { code: 429, message: '操作过于频繁，请 15 分钟后再试' },
});

app.get('/api/health', (_req, res) => {
  res.json({ code: 0, status: 'ok', time: new Date().toISOString() });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/meta', metaRoutes);
app.use('/api/prompts', promptRoutes);
app.use('/api/admin', adminRoutes);

// 未匹配的 API 路由统一返回 JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ code: 404, message: '接口不存在' });
});

// 生产环境托管 Vue3 构建产物（前端静态文件 + SPA history 回退）
if (fs.existsSync(config.webDistDir)) {
  app.use(express.static(config.webDistDir, { maxAge: '1h', index: false }));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(config.webDistDir, 'index.html'));
  });
}

// 全局错误处理
app.use((err, _req, res, _next) => {
  log('ERROR', `${err.stack || err.message || err}`);
  if (res.headersSent) return;
  const status = err.status || 500;
  res.status(status).json({ code: status, message: status === 500 ? '服务器开小差了，请稍后再试' : err.message });
});

export default app;
