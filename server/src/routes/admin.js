import { Router } from 'express';
import { db } from '../db.js';
import { adminRequired } from '../middleware/auth.js';

const router = Router();
router.use(adminRequired);

// 管理后台概览统计
router.get('/stats', (_req, res) => {
  const totals = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM users WHERE status = 1) AS active_users,
      (SELECT COUNT(*) FROM prompts) AS prompts,
      (SELECT COUNT(*) FROM prompts WHERE visibility = 'public' AND status = 'published') AS public_prompts,
      (SELECT COUNT(*) FROM prompts WHERE status = 'hidden') AS hidden_prompts,
      (SELECT COUNT(*) FROM prompts WHERE visibility = 'private') AS private_prompts,
      (SELECT COALESCE(SUM(views), 0) FROM prompts) AS views,
      (SELECT COALESCE(SUM(likes), 0) FROM prompts) AS likes,
      (SELECT COUNT(*) FROM favorites) AS favorites
  `).get();

  const today = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const todayStr = `${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(today.getDate())}`;
  const newToday = db.prepare('SELECT COUNT(*) AS c FROM prompts WHERE created_at LIKE ?').get(`${todayStr}%`).c;

  const byCategory = db.prepare(`
    SELECT COALESCE(c.name, '未分类') AS name, COUNT(p.id) AS value
    FROM prompts p LEFT JOIN categories c ON c.id = p.category_id
    GROUP BY p.category_id ORDER BY value DESC
  `).all();

  const topPrompts = db.prepare(`
    SELECT p.id, p.title, p.likes, p.views, u.nickname AS author_name
    FROM prompts p JOIN users u ON u.id = p.user_id
    WHERE p.visibility = 'public' AND p.status = 'published'
    ORDER BY p.likes DESC, p.views DESC LIMIT 5
  `).all();

  res.json({ code: 0, data: { totals: { ...totals, new_today: newToday }, by_category: byCategory, top_prompts: topPrompts } });
});

// 提示词管理列表（含私有与已下架）
router.get('/prompts', (req, res) => {
  const keyword = String(req.query.keyword || '').trim().slice(0, 50);
  const status = String(req.query.status || '');
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10));

  const where = [];
  const params = [];
  if (keyword) {
    where.push('(p.title LIKE ? OR u.nickname LIKE ? OR u.username LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  if (status === 'published' || status === 'hidden') {
    where.push('p.status = ?');
    params.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = db.prepare(`SELECT COUNT(*) AS c FROM prompts p JOIN users u ON u.id = p.user_id ${whereSql}`).get(...params).c;
  const rows = db.prepare(`
    SELECT p.id, p.title, p.visibility, p.status, p.likes, p.views, p.created_at, p.updated_at,
           u.nickname AS author_name, u.username AS author_username, COALESCE(c.name, '未分类') AS category_name
    FROM prompts p JOIN users u ON u.id = p.user_id LEFT JOIN categories c ON c.id = p.category_id
    ${whereSql}
    ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?
  `).all(...params, pageSize, (page - 1) * pageSize);

  res.json({ code: 0, data: { items: rows, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) } });
});

// 上架 / 下架提示词
router.patch('/prompts/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!['published', 'hidden'].includes(status)) {
    return res.status(400).json({ code: 400, message: '状态只能是 published 或 hidden' });
  }
  const r = db.prepare('UPDATE prompts SET status = ?, updated_at = datetime(\'now\', \'localtime\') WHERE id = ?').run(status, id);
  if (r.changes === 0) return res.status(404).json({ code: 404, message: '提示词不存在' });
  res.json({ code: 0, message: status === 'hidden' ? '已下架' : '已重新上架' });
});

// 删除任意提示词
router.delete('/prompts/:id', (req, res) => {
  const id = Number(req.params.id);
  const r = db.prepare('DELETE FROM prompts WHERE id = ?').run(id);
  if (r.changes === 0) return res.status(404).json({ code: 404, message: '提示词不存在' });
  res.json({ code: 0, message: '已删除' });
});

// 用户管理列表
router.get('/users', (req, res) => {
  const keyword = String(req.query.keyword || '').trim().slice(0, 50);
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 10));

  const where = [];
  const params = [];
  if (keyword) {
    where.push('(u.username LIKE ? OR u.nickname LIKE ? OR u.email LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = db.prepare(`SELECT COUNT(*) AS c FROM users u ${whereSql}`).get(...params).c;
  const rows = db.prepare(`
    SELECT u.id, u.username, u.nickname, u.email, u.role, u.status, u.created_at,
           (SELECT COUNT(*) FROM prompts p WHERE p.user_id = u.id) AS prompt_count,
           (SELECT COUNT(*) FROM favorites f WHERE f.user_id = u.id) AS favorite_count
    FROM users u ${whereSql}
    ORDER BY u.id ASC LIMIT ? OFFSET ?
  `).all(...params, pageSize, (page - 1) * pageSize);

  res.json({ code: 0, data: { items: rows, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) } });
});

// 启用 / 停用用户
router.patch('/users/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const status = Number(req.body?.status);
  if (![0, 1].includes(status)) {
    return res.status(400).json({ code: 400, message: '状态只能是 0 或 1' });
  }
  const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(id);
  if (!target) return res.status(404).json({ code: 404, message: '用户不存在' });
  if (target.id === req.user.id) return res.status(400).json({ code: 400, message: '不能停用当前登录的管理员账号' });
  if (target.role === 'admin' && status === 0) return res.status(400).json({ code: 400, message: '不能停用管理员账号' });

  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
  res.json({ code: 0, message: status === 1 ? '已启用' : '已停用' });
});

export default router;
