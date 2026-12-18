import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';

/** 生成 JWT：载荷只放用户 id、角色等非敏感信息 */
export function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

/** 从请求头解析 token 并查询最新用户状态 */
export function resolveUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = db
      .prepare('SELECT id, username, email, nickname, role, status, created_at FROM users WHERE id = ?')
      .get(payload.id);
    if (!user || user.status !== 1) return null;
    return user;
  } catch {
    return null;
  }
}

/** 可选登录态：有合法 token 就挂到 req.user 上，没有也放行 */
export function authOptional(req, _res, next) {
  req.user = resolveUser(req);
  next();
}

/** 必须登录 */
export function authRequired(req, res, next) {
  req.user = resolveUser(req);
  if (!req.user) {
    return res.status(401).json({ code: 401, message: '请先登录（登录状态可能已过期）' });
  }
  next();
}

/** 必须是管理员 */
export function adminRequired(req, res, next) {
  req.user = resolveUser(req);
  if (!req.user) {
    return res.status(401).json({ code: 401, message: '请先登录' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ code: 403, message: '无权访问，需要管理员权限' });
  }
  next();
}
