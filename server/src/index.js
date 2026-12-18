import app from './app.js';
import { config } from './config.js';
import { log } from './logger.js';

const server = app.listen(config.port, '0.0.0.0', () => {
  log('INFO', `PromptHub 服务已启动: http://0.0.0.0:${config.port} (env=${config.nodeEnv})`);
  if (!process.env.JWT_SECRET) {
    log('WARN', '未设置 JWT_SECRET，正在使用默认密钥，上线前请在 .env 中配置随机密钥');
  }
});

function shutdown(signal) {
  log('INFO', `收到 ${signal}，正在优雅关闭服务...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 8000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
