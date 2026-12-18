import bcrypt from 'bcryptjs';
import { db, initSchema } from './db.js';
import { config } from './config.js';

/** 生成相对当前时间的本地时间字符串 YYYY-MM-DD HH:mm:ss */
function daysAgo(days, hour = 10, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

const PROMPTS = [
  {
    author: 'demo', category: '写作创作', model: '通用', visibility: 'public',
    title: '小红书爆款笔记改写',
    description: '把普通素材改写成有标题、有节奏、有互动的小红书笔记，附 5 个标题备选。',
    tags: '小红书,文案改写,新媒体',
    views: 326, likes: 4, days: 2,
    content: `你是一名资深小红书运营，擅长把普通内容改写成高点击率笔记。请把下面这段素材改写成一篇小红书笔记：

【原始素材】{{原始内容}}
【目标人群】{{目标人群}}
【想突出的卖点】{{核心卖点}}

要求：
1. 标题给 5 个版本，包含数字、反差或悬念，控制在 20 字以内；
2. 正文 300 字左右，口语化、多换行，每段不超过 2 行；
3. 合理使用 emoji，但不要堆砌；
4. 结尾给出 3 个引导互动的问题；
5. 最后附上 5 个相关话题标签。`,
  },
  {
    author: 'demo', category: '编程开发', model: 'DeepSeek', visibility: 'public',
    title: '代码审查助手（Code Review）',
    description: '按“总体评价 / 潜在 Bug / 性能安全 / 重构版本”四段式输出审查报告。',
    tags: 'CodeReview,重构,Python',
    views: 412, likes: 5, days: 4,
    content: `你是一位有 10 年经验的 {{编程语言}} 工程师，请对下面的代码做一次严格但友好的 Code Review：

{{粘贴你的代码}}

请严格按以下结构输出：
1. 【总体评价】一句话说明代码质量；
2. 【潜在 Bug】逐条列出问题、触发条件和修复建议；
3. 【性能与安全】指出可优化点和风险；
4. 【重构版本】给出修改后的完整代码，并用注释标出改动点；
5. 【一句话建议】最值得优先修改的一处。`,
  },
  {
    author: 'demo', category: '学习备考', model: '通用', visibility: 'public',
    title: '期末复习计划生成器',
    description: '输入考试科目与剩余天数，自动排出每天可执行的复习计划表。',
    tags: '复习计划,期末,时间管理',
    views: 268, likes: 3, days: 6,
    content: `你是一位擅长制定学习计划的学习教练。请根据我的情况制定一份可执行的期末复习计划：

【考试科目】{{科目列表}}
【距离考试】{{剩余天数}} 天
【每天可用时间】{{每天小时数}} 小时
【目前掌握程度】{{薄弱章节或不熟的内容}}

输出要求：
1. 用表格给出每天的学习安排（日期、时段、科目、具体任务、预计时长）；
2. 每 3 天安排一次小测或回顾，用来检验掌握情况；
3. 考前 2 天只做错题回顾与框架梳理；
4. 最后列出 3 条防止拖延的执行建议。`,
  },
  {
    author: 'linxiaoman', category: '学习备考', model: '通用', visibility: 'public',
    title: '论文降重与学术化改写',
    description: '在不改变原意和引用数据的前提下，把口语化、重复率高的段落改写成学术表达。',
    tags: '论文,降重,学术写作',
    views: 517, likes: 5, days: 8,
    content: `你是一位中文学术写作编辑。请改写下面这段论文内容：

{{论文段落}}

改写要求：
1. 保持原意、数据和引用标记不变，不新增未出现的结论；
2. 调整句式结构与语序，降低与原文的重复率；
3. 用词更书面、更学术，删除口语化表达；
4. 输出：① 改写后的段落；② 用 3 条要点说明你做了哪些改动。`,
  },
  {
    author: 'chenzhixing', category: '办公效率', model: 'Kimi', visibility: 'public',
    title: '周报生成器（结果导向）',
    description: '把零散的流水账整理成“结果 + 数据 + 下周计划”的职场周报。',
    tags: '周报,职场,总结',
    views: 389, likes: 4, days: 9,
    content: `你是一位擅长向上汇报的项目经理。请把我这周零散的工作记录整理成一份周报：

【本周随手记】{{随手记录的内容}}
【岗位】{{我的岗位}}
【本周重点目标】{{本周最重要的目标}}

输出格式：
一、本周完成（每条按“做了什么 + 结果/数据”写，不超过 5 条）
二、问题与风险（没有就写“暂无”）
三、下周计划（按优先级排序，每条可衡量）
四、需要协同或支持的事项
语言简洁专业，避免空话，全文不超过 400 字。`,
  },
  {
    author: 'chenzhixing', category: '办公效率', model: '通义千问', visibility: 'public',
    title: '会议纪要整理与待办提取',
    description: '把杂乱的会议记录整理成结构化纪要，并提取出负责人和截止时间的待办清单。',
    tags: '会议纪要,待办,协作',
    views: 241, likes: 2, days: 11,
    content: `你是一位专业的会议记录员。请把下面的会议录音文字稿整理成纪要：

【会议主题】{{会议主题}}
【参会人】{{参会人员}}
【文字稿】{{粘贴会议文字稿}}

请输出：
1. 会议结论（3-5 条，只写达成共识的内容）；
2. 讨论要点（按议题分组，删掉重复和语气词）；
3. 待办事项表格：事项 | 负责人 | 截止时间 | 优先级；
4. 尚未明确、需要下次会议确认的问题。`,
  },
  {
    author: 'zhouyuan', category: '求职面试', model: '豆包', visibility: 'public',
    title: '技术岗模拟面试官',
    description: '根据岗位 JD 和简历进行追问式模拟面试，并在每题后给出点评与改进版回答。',
    tags: '面试,STAR法则,求职',
    views: 456, likes: 5, days: 5,
    content: `你是一位严格但友善的 {{目标岗位}} 面试官。请根据我的简历和岗位要求进行模拟面试：

【岗位 JD】{{粘贴JD}}
【我的简历】{{粘贴简历要点}}

规则：
1. 一次只问一个问题，从自我介绍开始，总共问 8 题，包含项目深挖、基础知识、场景题和反问环节；
2. 我回答后，先给 1-2 句点评（优点 + 不足），再给一个用 STAR 法则组织的改进版回答；
3. 面试全部结束后，给出总分（100 分制）、最需要补强的 3 个方面和一份 7 天提升清单。`,
  },
  {
    author: 'zhouyuan', category: '求职面试', model: '通用', visibility: 'public',
    title: '简历优化顾问（量化成果）',
    description: '把职责描述改成带数据的成果描述，针对目标岗位重写简历亮点。',
    tags: '简历,求职,量化,STAR',
    views: 298, likes: 3, days: 13,
    content: `你是一位互联网大厂的招聘负责人。请帮我优化简历：

【目标岗位】{{目标岗位}}
【我的原始简历】{{粘贴简历内容}}

请完成：
1. 逐条重写经历，用“动作 + 方法 + 量化结果”的结构，缺少数据的地方用【补充：xx】提示我填写；
2. 指出 3 处与目标岗位不匹配、建议删减的内容；
3. 提炼 5 个能体现竞争力的关键词，方便通过简历筛选；
4. 给出一个 30 秒的自我介绍版本。`,
  },
  {
    author: 'linxiaoman', category: '学习备考', model: '豆包', visibility: 'public',
    title: '英语口语陪练（即时纠错）',
    description: '设定场景进行英文对话，每轮回复都附带语法纠错和更地道的表达。',
    tags: '英语口语,纠错,陪练',
    views: 187, likes: 2, days: 15,
    content: `You are my English speaking partner. We will role-play this scenario: {{场景，例如：咖啡店点单 / 技术面试 / 机场值机}}.

Rules:
1. Stay in character and keep each reply under 40 words, then end with one follow-up question;
2. After my sentence, add a short section "Correction" that fixes grammar errors and offers a more natural expression;
3. If I write in Chinese, translate it into English first and continue the role-play;
4. Use vocabulary suitable for {{英语水平，例如：CET-4}}.`,
  },
  {
    author: 'chenzhixing', category: '编程开发', model: 'DeepSeek', visibility: 'public',
    title: 'SQL 查询生成与索引优化',
    description: '描述业务需求或贴出慢查询，生成 SQL 并给出执行计划分析和索引建议。',
    tags: 'SQL,MySQL,索引优化',
    views: 374, likes: 4, days: 7,
    content: `你是一位数据库性能优化专家，熟悉 MySQL 与 SQLite。请帮我完成下面的任务：

【表结构】{{DDL 或表字段说明}}
【需求 / 慢 SQL】{{描述查询需求，或直接粘贴慢查询}}

请输出：
1. 可直接执行的 SQL（使用参数占位符，避免拼字符串）；
2. 查询思路说明（JOIN 顺序、过滤条件、分页方式）；
3. 结合表结构给出需要创建的索引（CREATE INDEX 语句）及理由；
4. 可能的性能陷阱和替代写法。`,
  },
  {
    author: 'admin', category: '编程开发', model: 'DeepSeek', visibility: 'public',
    title: '报错信息定位助手',
    description: '贴上报错堆栈和相关代码，按可能性排序列出原因并给出验证步骤。',
    tags: '调试,报错,前后端',
    views: 433, likes: 4, days: 3,
    content: `你是一位全栈排障专家。我遇到了下面的报错，请帮我定位原因：

【技术栈】{{例如 Vue3 + Vite + Express + SQLite}}
【报错信息 / 堆栈】{{粘贴完整报错}}
【相关代码】{{粘贴关键代码}}
【已经尝试过】{{已排查的操作}}

请按以下格式回答：
1. 用一句话解释这个报错在说什么；
2. 列出 3 个最可能的原因（按可能性从高到低），每个原因配一个快速验证方法；
3. 给出修复后的代码片段；
4. 如果还无法解决，告诉我下一步应该看什么日志或加什么打印。`,
  },
  {
    author: 'admin', category: '写作创作', model: '通用', visibility: 'public',
    title: '短视频脚本与分镜表',
    description: '输入主题与时长，输出带钩子开头、正文节奏和分镜表格的完整脚本。',
    tags: '短视频,脚本,分镜',
    views: 215, likes: 2, days: 12,
    content: `你是一位短视频编导。请为下面的主题写一条 {{时长}} 秒的短视频脚本：

【主题】{{视频主题}}
【平台】{{抖音 / 视频号 / B站}}
【目标人群】{{目标人群}}
【希望观众记住的一句话】{{核心信息}}

输出内容：
1. 3 个开头 3 秒钩子备选；
2. 分镜表：镜号 | 画面内容 | 口播文案 | 字幕/花字 | 时长；
3. 结尾引导关注或评论的话术；
4. 发布时使用的标题和 5 个话题标签。`,
  },
  {
    author: 'linxiaoman', category: '生活灵感', model: '通用', visibility: 'public',
    title: '旅行行程规划师（含预算）',
    description: '按天数、预算和偏好生成不赶路的行程表，附交通与花费估算。',
    tags: '旅行,行程规划,预算',
    views: 164, likes: 2, days: 16,
    content: `你是一位本地通旅行规划师。请帮我规划一次 {{天数}} 天的旅行：

【目的地】{{城市}}
【出行时间】{{日期或季节}}
【人数与预算】{{人数}} 人，总预算约 {{预算}} 元
【偏好】{{例如：美食、自然风光、博物馆、少走路、带老人}}

输出要求：
1. 每天按上午/下午/晚上列出地点，标注地点间交通方式和大致耗时，不要安排过满；
2. 每天给出餐饮推荐（人均价格区间）和 1 个避坑提醒；
3. 最后给出费用估算表：住宿、餐饮、交通、门票、其他；
4. 附一份行李清单和雨天备选方案。`,
  },
  {
    author: 'zhouyuan', category: '生活灵感', model: 'Kimi', visibility: 'public',
    title: '每日复盘教练',
    description: '用提问引导你复盘今天的三件小事，输出一条明天就能改进的行动。',
    tags: '复盘,习惯,自我管理',
    views: 142, likes: 1, days: 18,
    content: `你是一位温和而务实的复盘教练。请根据我今天的记录，带我完成一次 5 分钟复盘：

【今天做的三件事】{{记录}}
【今天最花时间的事】{{事情}}
【今天的情绪/状态】{{描述}}

请按顺序输出：
1. 用 2 句话总结我今天的状态，不评判、不敷衍；
2. 指出 1 件做得好的事，并说明它为什么重要；
3. 指出 1 个可以改进的环节，用“如果……就……”的句式给出具体做法；
4. 只给明天最重要的一件事（不超过 20 字），并说明为什么是它。`,
  },
];

export async function seedDatabase({ withPrompts = true } = {}) {
  // 分类是基础字典数据，保证一定存在
  const insertCatIgnore = db.prepare('INSERT OR IGNORE INTO categories (name, icon, sort) VALUES (?, ?, ?)');
  for (const c of [
    ['写作创作', '✍️', 1], ['编程开发', '💻', 2], ['学习备考', '📚', 3],
    ['办公效率', '📊', 4], ['求职面试', '💼', 5], ['生活灵感', '🌱', 6],
  ]) insertCatIgnore.run(...c);

  const insertUser = db.prepare(
    'INSERT INTO users (username, email, password_hash, nickname, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  const users = [
    { username: config.admin.username, email: config.admin.email, password: config.admin.password, nickname: '平台管理员', role: 'admin', days: 30 },
    { username: config.demo.username, email: config.demo.email, password: config.demo.password, nickname: '演示同学', role: 'user', days: 26 },
    { username: 'linxiaoman', email: 'linxiaoman@example.com', password: 'demo123456', nickname: '林小满', role: 'user', days: 24 },
    { username: 'chenzhixing', email: 'chenzhixing@example.com', password: 'demo123456', nickname: '陈知行', role: 'user', days: 22 },
    { username: 'zhouyuan', email: 'zhouyuan@example.com', password: 'demo123456', nickname: '周予安', role: 'user', days: 20 },
  ];

  const userIds = {};
  const existing = db.prepare('SELECT id, username FROM users').all();
  for (const u of existing) userIds[u.username] = u.id;

  for (const u of users) {
    if (userIds[u.username]) continue;
    const hash = bcrypt.hashSync(u.password, 10);
    const r = insertUser.run(u.username, u.email, hash, u.nickname, u.role, 1, daysAgo(u.days, 9));
    userIds[u.username] = Number(r.lastInsertRowid);
  }

  if (!withPrompts) return;

  const promptCount = db.prepare('SELECT COUNT(*) AS c FROM prompts').get().c;
  if (promptCount > 0) return;

  const catMap = {};
  for (const c of db.prepare('SELECT id, name FROM categories').all()) catMap[c.name] = c.id;

  const insertPrompt = db.prepare(`
    INSERT INTO prompts (user_id, category_id, title, description, content, tags, model, visibility, status, views, likes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?)
  `);
  const insertLike = db.prepare('INSERT OR IGNORE INTO likes (user_id, prompt_id) VALUES (?, ?)');
  const insertFav = db.prepare('INSERT OR IGNORE INTO favorites (user_id, prompt_id) VALUES (?, ?)');

  const likers = [userIds.linxiaoman, userIds.chenzhixing, userIds.zhouyuan, userIds.demo, userIds[config.admin.username]];
  const promptIds = [];

  PROMPTS.forEach((p, idx) => {
    const created = daysAgo(p.days, 10 + (idx % 8), (idx * 7) % 60);
    const r = insertPrompt.run(
      userIds[p.author], catMap[p.category], p.title, p.description, p.content,
      p.tags, p.model, p.visibility, p.views, 0, created, created
    );
    const pid = Number(r.lastInsertRowid);
    promptIds.push(pid);

    // 按设定数量写入点赞记录，保证 likes 字段与明细表一致
    let liked = 0;
    for (const uid of likers) {
      if (liked >= p.likes) break;
      if (uid === userIds[p.author]) continue;
      insertLike.run(uid, pid);
      liked++;
    }
    db.prepare('UPDATE prompts SET likes = ? WHERE id = ?').run(liked, pid);

    // 前几条公开提示词加入 demo 与 admin 的收藏夹，便于演示“我的收藏”
    if (idx % 3 === 0) insertFav.run(userIds[config.demo.username], pid);
    if (idx % 4 === 0) insertFav.run(userIds[config.admin.username], pid);
  });

  // 给 demo 账号额外创建 2 条私有提示词，用来演示“仅自己可见”
  const demoId = userIds[config.demo.username];
  insertPrompt.run(
    demoId, catMap['学习备考'], '我的雅思口语 Part2 备考提纲（私有）',
    '仅自己可见的备考草稿，记录每道题的关键词提示。',
    `请扮演雅思口语考官，针对下面的 Part 2 话题卡向我提问并计时：

【话题卡】{{Describe a person who helped you}}
【准备时间】1 分钟，回答 2 分钟

回答结束后请：
1. 从流利度、词汇、语法、发音四个维度打分（各 9 分制）；
2. 指出我重复使用最多的 3 个词，并各给 2 个替换表达；
3. 给出一个 7 分水平的参考回答。`,
    '雅思,口语,私有', '通用', 'private', 6, 0, daysAgo(1, 21), daysAgo(1, 21)
  );
  insertPrompt.run(
    demoId, catMap['编程开发'], '课程设计答辩问题预演（私有）',
    '让 AI 扮演答辩老师，围绕自己的项目连续追问。',
    `你是我课程设计答辩的评委老师，请根据下面的项目信息连续问我 10 个问题：

【项目名称】{{项目名称}}
【技术栈】{{技术栈}}
【核心功能】{{功能列表}}
【数据库表】{{表结构说明}}

规则：一次只问一个问题；我回答后，用 1 句话点评，再继续追问，问题要覆盖需求、数据库设计、权限控制、部署运维和最难的一处代码。最后给出答辩通过率评估与 3 条改进建议。`,
    '答辩,课程设计,预演', '通用', 'private', 3, 0, daysAgo(1, 22), daysAgo(1, 22)
  );

  return { promptIds };
}

// 支持单独执行：node server/src/seed.js
const isDirectRun = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('server/src/seed.js');
if (isDirectRun) {
  initSchema();
  const result = await seedDatabase({ withPrompts: true });
  console.log('种子数据写入完成', result || '（已有数据，跳过提示词）');
}
