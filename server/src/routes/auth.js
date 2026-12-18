import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { signToken, authRequired } from '../middleware/auth.js';

const router = Router();

const USERNAME_RE = /^[a-zA-Z0-9_\u4e00-\u9fa5]{2,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(u) {
  return { id: u.id, username: u.username, email: u.email, nickname: u.nickname, role: u.role, status: u.status, created_at: u.created_at };
}

// 注册
router.post('/register', (req, res) => {
  const { username, email, password, nickname } = req.body || {};

  if (!USERNAME_RE.test(String(username || '').trim())) {
    return res.status(400).json({ code: 400, message: '用户名需为 2-20 位中文、字母、数字或下划线' });
  }
  if (!EMAIL_RE.test(String(email || '').trim())) {
    return res.status(400).json({ code: 400, message: '请输入正确的邮箱地址' });
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 64) {
    return res.status(400).json({ code: 400, message: '密码长度需为 6-64 位' });
  }
  if (nickname && String(nickname).trim().length > 20) {
    return res.status(400).json({ code: 400, message: '昵称不能超过 20 个字' });
  }

  const uname = String(username).trim();
  const mail = String(email).trim();
  const exists = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(uname, mail);
  if (exists) {
    return res.status(409).json({ code: 409, message: '用户名或邮箱已被注册' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (username, email, password_hash, nickname, role, status) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uname, mail, hash, String(nickname || '').trim() || uname, 'user', 1);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid));
  const token = signToken(user);
  res.status(201).json({ code: 0, message: '注册成功', data: { token, user: publicUser(user) } });
});

// 登录：支持用户名或邮箱
router.post('/login', (req, res) => {
  const { account, password } = req.body || {};
  if (!account || !password) {
    return res.status(400).json({ code: 400, message: '请输入账号和密码' });
  }
  const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(String(account).trim(), String(account).trim());
  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({ code: 401, message: '账号或密码错误' });
  }
  if (user.status !== 1) {
    return res.status(403).json({ code: 403, message: '该账号已被管理员停用，请联系管理员' });
  }
  const token = signToken(user);
  res.json({ code: 0, message: '登录成功', data: { token, user: publicUser(user) } });
});

// 当前登录用户信息
router.get('/me', authRequired, (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ code: 0, data: publicUser(row) });
});

export default router;
