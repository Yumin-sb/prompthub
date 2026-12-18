import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

// 分类列表（含公开提示词数量）
router.get('/categories', (_req, res) => {
  const rows = db.prepare(`
    SELECT c.id, c.name, c.icon, c.sort,
           (SELECT COUNT(*) FROM prompts p WHERE p.category_id = c.id AND p.visibility = 'public' AND p.status = 'published') AS count
    FROM categories c
    ORDER BY c.sort ASC, c.id ASC
  `).all();
  res.json({ code: 0, data: rows });
});

// 首页统计（公开数据）
router.get('/stats', (_req, res) => {
  const row = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM prompts WHERE visibility = 'public' AND status = 'published') AS prompts,
      (SELECT COUNT(*) FROM users WHERE status = 1) AS users,
      (SELECT COUNT(*) FROM categories) AS categories,
      (SELECT COALESCE(SUM(views), 0) FROM prompts WHERE visibility = 'public' AND status = 'published') AS views,
      (SELECT COALESCE(SUM(likes), 0) FROM prompts WHERE visibility = 'public' AND status = 'published') AS likes
  `).get();
  res.json({ code: 0, data: row });
});

export default router;
