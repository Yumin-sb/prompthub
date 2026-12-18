import { Router } from 'express';
import { db } from '../db.js';
import { authOptional, authRequired } from '../middleware/auth.js';

const router = Router();

const nowLocal = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

/** 校验并清洗提示词表单数据 */
function validatePrompt(body) {
  const title = String(body.title ?? '').trim();
  const description = String(body.description ?? '').trim();
  const content = String(body.content ?? '').trim();
  const model = String(body.model ?? '').trim() || '通用';
  const visibility = body.visibility === 'private' ? 'private' : 'public';

  if (title.length < 2 || title.length > 60) return { error: '标题长度需在 2-60 字之间' };
  if (description.length > 240) return { error: '简介不能超过 240 字' };
  if (content.length < 10) return { error: '提示词正文至少 10 个字' };
  if (content.length > 8000) return { error: '提示词正文不能超过 8000 字' };
  if (model.length > 30) return { error: '适用模型名称过长' };

  let rawTags = body.tags ?? '';
  if (Array.isArray(rawTags)) rawTags = rawTags.join(',');
  const tags = [...new Set(String(rawTags).split(/[,，、\s]+/).map((t) => t.trim().replace(/^#/, '')).filter(Boolean))]
    .slice(0, 8)
    .map((t) => t.slice(0, 16));

  let categoryId = null;
  if (body.categoryId !== null && body.categoryId !== undefined && body.categoryId !== '') {
    categoryId = Number(body.categoryId);
    if (!Number.isInteger(categoryId) || !db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)) {
      return { error: '所选分类不存在' };
    }
  }

  return { data: { title, description, content, model, visibility, tags: tags.join(','), categoryId } };
}

function formatPrompt(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    description: row.description,
    content: row.content,
    tags: row.tags ? row.tags.split(',').filter(Boolean) : [],
    model: row.model,
    visibility: row.visibility,
    status: row.status,
    views: row.views,
    likes: row.likes,
    created_at: row.created_at,
    updated_at: row.updated_at,
    author: { id: row.user_id, nickname: row.author_name, username: row.author_username },
    category: row.category_id ? { id: row.category_id, name: row.category_name, icon: row.category_icon } : null,
    liked: Boolean(row.liked),
    favorited: Boolean(row.favorited),
  };
}

const SELECT_BASE = `
  SELECT p.*, u.nickname AS author_name, u.username AS author_username,
         c.name AS category_name, c.icon AS category_icon,
         CASE WHEN ? IS NOT NULL THEN (SELECT COUNT(*) FROM likes l WHERE l.prompt_id = p.id AND l.user_id = ?) ELSE 0 END AS liked,
         CASE WHEN ? IS NOT NULL THEN (SELECT COUNT(*) FROM favorites f WHERE f.prompt_id = p.id AND f.user_id = ?) ELSE 0 END AS favorited
  FROM prompts p
  JOIN users u ON u.id = p.user_id
  LEFT JOIN categories c ON c.id = p.category_id
`;

/** 列表查询：广场 / 我的提示词 / 我的收藏，共用一个分页 + 搜索实现 */
router.get('/', authOptional, (req, res) => {
  const scope = String(req.query.scope || 'public');
  const keyword = String(req.query.keyword || '').trim().slice(0, 50);
  const categoryId = Number(req.query.categoryId) || 0;
  const sort = String(req.query.sort || 'latest');
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(24, Math.max(1, Number(req.query.pageSize) || 9));
  const uid = req.user?.id ?? null;

  const where = [];
  const params = [uid, uid, uid, uid];

  if (scope === 'mine') {
    if (!uid) return res.status(401).json({ code: 401, message: '请先登录' });
    where.push('p.user_id = ?');
    params.push(uid);
    if (req.query.visibility === 'public' || req.query.visibility === 'private') {
      where.push('p.visibility = ?');
      params.push(req.query.visibility);
    }
  } else if (scope === 'favorites') {
    if (!uid) return res.status(401).json({ code: 401, message: '请先登录' });
    where.push("p.visibility = 'public' AND p.status = 'published'");
    where.push('EXISTS (SELECT 1 FROM favorites fav WHERE fav.prompt_id = p.id AND fav.user_id = ?)');
    params.push(uid);
  } else {
    where.push("p.visibility = 'public' AND p.status = 'published'");
  }

  if (keyword) {
    where.push('(p.title LIKE ? OR p.description LIKE ? OR p.tags LIKE ? OR p.model LIKE ?)');
    const like = `%${keyword}%`;
    params.push(like, like, like, like);
  }
  if (categoryId) {
    where.push('p.category_id = ?');
    params.push(categoryId);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql =
    sort === 'hot'
      ? 'ORDER BY p.likes DESC, p.views DESC, p.id DESC'
      : sort === 'views'
        ? 'ORDER BY p.views DESC, p.id DESC'
        : scope === 'mine'
          ? 'ORDER BY p.updated_at DESC, p.id DESC'
          : 'ORDER BY p.created_at DESC, p.id DESC';

  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM prompts p JOIN users u ON u.id = p.user_id ${whereSql}`)
    .get(...params.slice(4)).c;

  const rows = db
    .prepare(`${SELECT_BASE} ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
    .all(...params, pageSize, (page - 1) * pageSize);

  res.json({
    code: 0,
    data: {
      items: rows.map(formatPrompt),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
});

// 详情：私有/已下架仅作者本人或管理员可见
router.get('/:id', authOptional, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ code: 400, message: '无效的 ID' });

  const uid = req.user?.id ?? null;
  const row = db
    .prepare(`${SELECT_BASE} WHERE p.id = ?`)
    .get(uid, uid, uid, uid, id);
  if (!row) return res.status(404).json({ code: 404, message: '提示词不存在或已被删除' });

  const isOwner = uid !== null && row.user_id === uid;
  const isAdmin = req.user?.role === 'admin';
  if ((row.visibility === 'private' || row.status === 'hidden') && !isOwner && !isAdmin) {
    return res.status(403).json({ code: 403, message: '该提示词未公开，无权查看' });
  }

  // 非作者浏览时浏览数 +1
  if (!isOwner) {
    db.prepare('UPDATE prompts SET views = views + 1 WHERE id = ?').run(id);
    row.views += 1;
  }

  const related = db.prepare(`${SELECT_BASE}
    WHERE p.visibility = 'public' AND p.status = 'published' AND p.id != ?
      AND (p.category_id = ? OR p.category_id IS NULL)
    ORDER BY p.likes DESC, p.views DESC LIMIT 3
  `).all(uid, uid, uid, uid, id, row.category_id ?? -1);

  res.json({
    code: 0,
    data: {
      ...formatPrompt(row),
      is_owner: isOwner,
      related: related.map(formatPrompt),
    },
  });
});

// 新建提示词
router.post('/', authRequired, (req, res) => {
  const { data, error } = validatePrompt(req.body || {});
  if (error) return res.status(400).json({ code: 400, message: error });

  const ts = nowLocal();
  const r = db.prepare(`
    INSERT INTO prompts (user_id, category_id, title, description, content, tags, model, visibility, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)
  `).run(req.user.id, data.categoryId, data.title, data.description, data.content, data.tags, data.model, data.visibility, ts, ts);

  res.status(201).json({ code: 0, message: '创建成功', data: { id: Number(r.lastInsertRowid) } });
});

// 修改提示词：只有作者本人或管理员可以改
router.put('/:id', authRequired, (req, res) => {
  const id = Number(req.params.id);
  const own = db.prepare('SELECT user_id FROM prompts WHERE id = ?').get(id);
  if (!own) return res.status(404).json({ code: 404, message: '提示词不存在' });
  if (own.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ code: 403, message: '只能编辑自己创建的提示词' });
  }

  const { data, error } = validatePrompt(req.body || {});
  if (error) return res.status(400).json({ code: 400, message: error });

  db.prepare(`
    UPDATE prompts SET category_id = ?, title = ?, description = ?, content = ?, tags = ?, model = ?, visibility = ?, updated_at = ?
    WHERE id = ?
  `).run(data.categoryId, data.title, data.description, data.content, data.tags, data.model, data.visibility, nowLocal(), id);

  res.json({ code: 0, message: '保存成功', data: { id } });
});

// 删除提示词
router.delete('/:id', authRequired, (req, res) => {
  const id = Number(req.params.id);
  const own = db.prepare('SELECT user_id FROM prompts WHERE id = ?').get(id);
  if (!own) return res.status(404).json({ code: 404, message: '提示词不存在' });
  if (own.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ code: 403, message: '只能删除自己创建的提示词' });
  }
  db.prepare('DELETE FROM prompts WHERE id = ?').run(id);
  res.json({ code: 0, message: '已删除' });
});

// 点赞 / 取消点赞（幂等切换）
router.post('/:id/like', authRequired, (req, res) => {
  const id = Number(req.params.id);
  const p = db.prepare('SELECT id, status, visibility, user_id FROM prompts WHERE id = ?').get(id);
  if (!p) return res.status(404).json({ code: 404, message: '提示词不存在' });
  if ((p.status === 'hidden' || p.visibility === 'private') && p.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ code: 403, message: '无权操作' });
  }

  const exists = db.prepare('SELECT 1 AS x FROM likes WHERE user_id = ? AND prompt_id = ?').get(req.user.id, id);
  if (exists) db.prepare('DELETE FROM likes WHERE user_id = ? AND prompt_id = ?').run(req.user.id, id);
  else db.prepare('INSERT INTO likes (user_id, prompt_id) VALUES (?, ?)').run(req.user.id, id);

  db.prepare('UPDATE prompts SET likes = (SELECT COUNT(*) FROM likes WHERE prompt_id = ?) WHERE id = ?').run(id, id);
  const likes = db.prepare('SELECT likes FROM prompts WHERE id = ?').get(id).likes;
  res.json({ code: 0, data: { liked: !exists, likes } });
});

// 收藏 / 取消收藏（幂等切换）
router.post('/:id/favorite', authRequired, (req, res) => {
  const id = Number(req.params.id);
  const p = db.prepare('SELECT id, status, visibility, user_id FROM prompts WHERE id = ?').get(id);
  if (!p) return res.status(404).json({ code: 404, message: '提示词不存在' });
  if ((p.status === 'hidden' || p.visibility === 'private') && p.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ code: 403, message: '无权操作' });
  }

  const exists = db.prepare('SELECT 1 AS x FROM favorites WHERE user_id = ? AND prompt_id = ?').get(req.user.id, id);
  if (exists) db.prepare('DELETE FROM favorites WHERE user_id = ? AND prompt_id = ?').run(req.user.id, id);
  else db.prepare('INSERT INTO favorites (user_id, prompt_id) VALUES (?, ?)').run(req.user.id, id);

  res.json({ code: 0, data: { favorited: !exists } });
});

export default router;
