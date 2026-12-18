# 💡 PromptHub — AI 提示词灵感库

一个真实可用的全栈 Web 作品：**收集、分享、管理你的 AI 提示词**。

> 谁会用：日常高频使用 AI（DeepSeek、豆包、Kimi 等）的学生和上班族。
> 解决什么问题：好用的提示词散落在聊天记录里，换了会话就丢了；PromptHub 让提示词像收藏夹一样被分类、搜索、点赞、复用。
> 现有方案哪里不好：聊天记录无法沉淀、Excel 记提示词不能搜索分享、国外 Prompt 平台不适合国内模型生态。

## 🧱 技术栈

| 层 | 技术 | 说明 |
|---|---|---|
| 前端 | Vue3 + Vite + Vue Router + Pinia + Axios | 6 个业务页面，路由懒加载、状态管理、统一接口封装，适配手机与桌面 |
| 后端 | Node.js 22 + Express 4 | JWT 认证、RBAC 权限控制、接口限流、请求日志、优雅停机 |
| 数据库 | SQLite（node:sqlite 内置驱动） | 主键/外键/索引齐全，自动建表 + 初始化演示数据，支持备份脚本 |

## 📄 页面清单（≥3 个业务页面）

1. **提示词广场 `/`** — 公开提示词列表：关键词搜索、6 大分类筛选、3 种排序、分页、平台统计看板
2. **登录/注册 `/login`** — 用户名/邮箱 + 密码登录，JWT 会话
3. **提示词详情 `/prompt/:id`** — 正文展示、一键复制、点赞、收藏、浏览计数、相关推荐、作者/管理员编辑删除
4. **创建/编辑 `/editor` `/editor/:id`** — 表单校验、标签解析、分类选择、公开/私有可能性
5. **我的 `/mine`** — 我的提示词管理（编辑/删除）+ 我的收藏夹
6. **管理后台 `/admin`**（仅管理员）— 数据概览、提示词上下架/删除、用户启用/停用

## 🔐 权限控制

- 未登录：可浏览广场与公开详情，不能创建/点赞/收藏
- 普通用户：只能编辑/删除**自己**的提示词，可设公开或私有
- 管理员：可管理全部提示词（下架/删除）与用户（停用/启用），停用账号无法登录、其 token 立即失效（每次请求查库校验）

## 🗃 数据库设计（SQLite，5 张表）

- `users`（用户，角色 user/admin，状态 0/1）
- `categories`（分类）
- `prompts`（核心业务表，外键 → users/categories）
- `favorites`（用户-提示词多对多收藏，复合主键）
- `likes`（用户-提示词多对多点赞，复合主键）
- 建表脚本见 `server/src/db.js`（SCHEMA_SQL，含 7 个常用索引），初始化数据见 `server/src/seed.js`，首次启动自动写入

## 🚀 本地运行

```bash
# 环境要求：Node.js >= 22.5（使用内置 node:sqlite）
npm install                # 后端依赖
npm run install:web        # 前端依赖
npm run build:web          # 构建前端到 web/dist
npm start                  # 生产模式启动（默认 3000 端口）
# 开发模式：npm run dev:server + npm run dev:web
```

环境变量复制 `.env.example` 为 `.env` 后按需修改（JWT 密钥、端口、初始账号等），**.env 不入库**，仓库只保留 `.env.example`。

## 🧪 测试账号

| 角色 | 账号 | 密码 |
|---|---|---|
| 普通用户 | demo | demo123456 |
| 管理员 | admin | admin123456 |

（也可直接在登录页点击测试账号快捷填入；首次启动会自动生成 12 条演示提示词。）

## ☁️ 部署说明

- 部署平台：Node 单端口全栈部署（Express 同时提供 `/api` 接口与 Vue 静态资源 + SPA history 回退），环境变量通过平台注入 `PORT` / `JWT_SECRET` / `NODE_ENV` 等
- 日志：`server/logs/` 每日日志文件，含请求日志（路径/状态码/耗时）与错误堆栈
- 备份：`npm run backup` 将 SQLite 数据库快照备份到 `server/data/backups/`（带时间戳），可配定时任务

## 📁 目录结构

```
prompthub/
├── package.json          # 后端依赖与启动脚本
├── .env.example          # 环境变量模板
├── web/                  # Vue3 前端（Vite）
│   └── src/{pages,stores,router.js,api.js,App.vue}
└── server/
    ├── src/{routes,middleware,db.js,config.js,app.js,index.js,logger.js,seed.js}
    └── scripts/backup.js # 数据库备份
```
