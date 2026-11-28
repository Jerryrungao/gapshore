'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'gapshore2026';

const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// SQLite Database Setup & Initial Seed
// ---------------------------------------------------------------------------
const db = new DatabaseSync(path.join(DATA_DIR, 'gapshore.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK(type IN ('vent', 'guide')),
    tag TEXT DEFAULT '',
    author TEXT NOT NULL,
    content TEXT NOT NULL,
    image_url TEXT DEFAULT '',
    reactions INTEGER NOT NULL DEFAULT 0,
    ip TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS stories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day_label TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    quote TEXT DEFAULT '',
    hero_image TEXT DEFAULT '',
    hero_caption TEXT DEFAULT '',
    images_json TEXT DEFAULT '[]',
    grid_cols INTEGER DEFAULT 3,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS kv (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS long_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    author TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    images_json TEXT DEFAULT '[]',
    reactions INTEGER NOT NULL DEFAULT 1,
    ip TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS post_emotions (
    post_id INTEGER PRIMARY KEY,
    comforts INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    author TEXT NOT NULL,
    content TEXT NOT NULL,
    images_json TEXT DEFAULT '[]',
    ip TEXT DEFAULT '',
    created_at INTEGER NOT NULL
  );
`);

function getKV(key, fallback) {
  const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function setKV(key, value) {
  db.prepare(
    'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, String(value));
}

function seedIfEmpty() {
  if (!getKV('visits', null)) {
    setKV('visits', '128');
  }
  if (!getKV('settings', null)) {
    setKV(
      'settings',
      JSON.stringify({
        contactEmail: 'hello@gapshore.me',
        contactXhs: '小红书搜索：GapShore失业自救指南',
        contactWechat: '公众号：GapShore（可在后台修改）',
        tipNote: '完全随缘，如果这里曾让你稍微安心一点，欢迎请我喝杯美式，帮我一起续费这台香港/日本小服务器。',
        tipQrImage: ''
      })
    );
  }

  const postCount = db.prepare('SELECT COUNT(*) AS c FROM posts').get().c;
  if (postCount === 0) {
    const now = Date.now();
    const insertPost = db.prepare(
      'INSERT INTO posts (type, tag, author, content, image_url, reactions, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertPost.run(
      'vent',
      '',
      '离职第 5 天',
      '刚才一个人去公园坐了两个小时，发现原来周三下午的阳光这么好看。虽然还是有点焦虑，但没前两天那么窒息了。',
      '',
      46,
      now - 1000 * 60 * 18
    );
    insertPost.run(
      'vent',
      '',
      '上海 · 前产品',
      '忍住没当场签自愿离职，今天终于谈下了 N+1。谢谢之前看到的大实话，真的别为了面子丢了钱。',
      '',
      82,
      now - 1000 * 60 * 95
    );
    insertPost.run(
      'guide',
      '避坑',
      '过来人阿哲',
      '千万别在刚被裁的第一个月去加盟奶茶/轻资产创业，也别买几千块的“AI 转型保就业课”，焦虑时花出去的钱 99% 是学费。',
      '',
      94,
      now - 1000 * 60 * 240
    );
    insertPost.run(
      'guide',
      '赔偿',
      'HR 朋友提醒',
      '离职证明一定核对是否写了“非因本人意愿中断就业”或“协商一致解除”，少这几个字可能领不到失业金和免费代缴医保。',
      '',
      71,
      now - 1000 * 60 * 480
    );
    insertPost.run(
      'guide',
      '心态',
      '空窗 4 个月上岸',
      '不要 24 小时挂在招聘软件上！每天只固定上午 9:30-11:30 投简历和复盘，下午把手机放一边去运动，状态会好十倍。',
      '',
      63,
      now - 1000 * 60 * 900
    );
    insertPost.run(
      'guide',
      '上岸',
      '广州前端',
      '先投 5 家不那么心仪的公司练手面试，把简历卡点暴露出来改两版，再投真正想去的公司，命中率翻倍。',
      '',
      55,
      now - 1000 * 60 * 1440
    );
  }

  const storyCount = db.prepare('SELECT COUNT(*) AS c FROM stories').get().c;
  if (storyCount === 0) {
    const now = Date.now();
    const insertStory = db.prepare(
      `INSERT INTO stories
        (day_label, title, body, quote, hero_image, hero_caption, images_json, grid_cols, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    insertStory.run(
      '2013 · 序章：误打误撞的旅游规划',
      '第一志愿化学，服从调剂进了第三产业',
      '当初报这个专业原因很简单：第一志愿填的是化学，勾选了服从调剂，机缘巧合就读了文理兼收的「旅游规划」。从就业来看其实并不乐观，毕业后大多数同学进了酒店、旅行社、少量考研去设计院，或者其他服务行业。\n\n但拉长时间线、撇开就业来讲，这个专业在大学里其实挺不错的。本科阶段大部分专业学到的东西都太浅太泛，而旅游专业有一个天然的 Bug——实习特别多，地点基本都是全国各大景区以及国内外五星级酒店。和现在的大学生一样，大家都喜欢趁机到各地去玩。',
      '拉长时间线回头看，很多当年觉得走偏的路，后来都成了你跨界转型的底色。',
      '',
      '',
      '[]',
      2,
      1,
      now - 3000
    );

    insertStory.run(
      '2013 暑期 · 西安三桥酒厂 & 第一台小米 2S',
      '月薪 1500 切包装盒，攒出当年的「性价比之王」',
      '插一段回忆：高考结束暑期兼职两个月，在西安三桥一家酒厂用机器切酒包装盒，月薪 1500。调试机器的南方大哥（算是副厂长）人特别好，月薪 8000 多，对当时的我真的很震惊 🤯。他劝我上大学报相关专业，说毕业薪水很高。可惜那时候我对社会分工和经济运转的认识相当浅薄，根本没 get 到他的好意。\n\n暑期结束到手 2800 多块，第一件事就是买手机——小米 2S，当年的性价比之王。那时雷总正搞饥饿营销，线上根本抢不到。我姐在西安建筑科技大学旁边的东鑫科贸卖 PSP 游戏机和卡带，就托人帮我买了一台，1999 加价 50。当年小米 2S 的配置，在学校里直接碾压同期一众机型。',
      '年轻时对社会和经济运转一无所知很正常，重要的是后来每次跌倒，你都愿意重新看清世界。',
      '/assets/story/story_05.png',
      '当年主角：小米 2S（1999 + 50 托人拿下）',
      JSON.stringify([
        { url: '/assets/story/story_01.png', caption: '同期对比 · 华为 C8815' },
        { url: '/assets/story/story_02.png', caption: '同期对比 · 三星 S7562' },
        { url: '/assets/story/story_03.png', caption: '同期对比 · 联想 A820' },
        { url: '/assets/story/story_04.png', caption: '同期对比 · 中兴 U950' }
      ]),
      2,
      2,
      now - 2000
    );

    insertStory.run(
      '2013 秋 · 大一的 QQ 空间碎片',
      '那时候微信刚兴起，大家的青春还住在 QQ 里',
      '大一过得很快，时间线太长，只能翻出当年 QQ 空间找回那些重要的瞬间：\n• 在两节思修课上闷头研究《盗墓笔记》地图 😂\n• 迷上动漫《犬夜叉》，激动见证广州恒大亚冠夺冠\n• 买了一整盒「骨灰级」三国杀，宿舍里天天开局\n• 高中喜欢的人送的那盆花渐渐泛白、蔫了（可惜最后走散）\n• 手滑不小心卸载了手机 QQ，聊天记录再也找不回来',
      '翻看十年前的 QQ 空间才发现，当年以为天大的遗憾，放到更长的人生里，都只是温柔的序章。',
      '',
      '',
      JSON.stringify([
        { url: '/assets/story/story_08.jpeg', caption: '盗墓笔记地图' },
        { url: '/assets/story/story_06.jpeg', caption: '犬夜叉' },
        { url: '/assets/story/story_07.jpeg', caption: '恒大亚冠夺冠' },
        { url: '/assets/story/story_10.jpeg', caption: '骨灰级三国杀' },
        { url: '/assets/story/story_09.jpeg', caption: '那盆泛白的花' },
        { url: '/assets/story/story_11.jpeg', caption: '手滑卸载 QQ' }
      ]),
      3,
      3,
      now - 1000
    );
  }
}

seedIfEmpty();

// ---------------------------------------------------------------------------
// Security, Rate Limiting & Content Filter (先发后审防护)
// ---------------------------------------------------------------------------
const sessions = new Set();
const rateMap = new Map();

const BLOCKED_WORDS = [
  '博彩', '赌博', '代开发票', '办证', '刷单', '兼职日结加微',
  '色情', '约炮', '裸聊', 'VPN购买', '翻墙机场'
];

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(key, maxHits, windowMs) {
  const now = Date.now();
  const list = (rateMap.get(key) || []).filter(t => now - t < windowMs);
  if (list.length >= maxHits) {
    rateMap.set(key, list);
    return false;
  }
  list.push(now);
  rateMap.set(key, list);
  return true;
}

function containsSpam(text) {
  const lower = text.toLowerCase();
  for (const w of BLOCKED_WORDS) {
    if (lower.includes(w.toLowerCase())) return true;
  }
  const urlMatches = text.match(/https?:\/\//gi);
  if (urlMatches && urlMatches.length >= 2) return true;
  return false;
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  raw.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return out;
}

function isAdmin(req) {
  const cookies = parseCookies(req);
  return Boolean(cookies.gs_admin && sessions.has(cookies.gs_admin));
}

function saveBase64Image(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return '';
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) return '';
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 3 * 1024 * 1024) {
    throw new Error('图片体积超过 3MB 限制');
  }
  const name = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buf);
  return `/uploads/${name}`;
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('请求内容过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('JSON 格式错误'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function serveStaticFile(res, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400'
  });
  fs.createReadStream(filePath).pipe(res);
}

function formatRelTime(ts) {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} 小时前`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} 天前`;
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parsePostImages(raw) {
  if (!raw) return [];
  if (raw.startsWith('[')) {
    try { return JSON.parse(raw).filter(Boolean); } catch { return []; }
  }
  return [raw];
}

function loadPublicData() {
  const emoRows = db.prepare('SELECT post_id, comforts, likes FROM post_emotions').all();
  const emoMap = new Map(emoRows.map(r => [r.post_id, r]));

  const commentRows = db
    .prepare('SELECT id, post_id, author, content, images_json, created_at FROM comments ORDER BY id ASC')
    .all();
  const commentMap = new Map();
  commentRows.forEach(c => {
    const arr = commentMap.get(c.post_id) || [];
    arr.push({
      id: c.id,
      post_id: c.post_id,
      author: c.author,
      content: c.content,
      images: JSON.parse(c.images_json || '[]'),
      timeLabel: formatRelTime(c.created_at)
    });
    commentMap.set(c.post_id, arr);
  });

  const posts = db
    .prepare('SELECT id, type, tag, author, content, image_url, reactions, created_at FROM posts ORDER BY id DESC LIMIT 120')
    .all()
    .map(p => {
      const em = emoMap.get(p.id) || { comforts: 0, likes: 0 };
      const imgs = parsePostImages(p.image_url);
      return {
        ...p,
        image_url: imgs[0] || '',
        images: imgs,
        hugs: p.reactions,
        comforts: em.comforts,
        likes: em.likes,
        comments: commentMap.get(p.id) || [],
        timeLabel: formatRelTime(p.created_at)
      };
    });

  const vents = posts.filter(p => p.type === 'vent');
  const guides = posts.filter(p => p.type === 'guide');
  const stories = db
    .prepare('SELECT * FROM stories ORDER BY sort_order ASC, id ASC')
    .all()
    .map(s => ({
      ...s,
      images: JSON.parse(s.images_json || '[]')
    }));

  const longPosts = db
    .prepare('SELECT id, author, title, content, images_json, reactions, created_at FROM long_posts ORDER BY id DESC LIMIT 60')
    .all()
    .map(lp => ({
      ...lp,
      images: JSON.parse(lp.images_json || '[]'),
      timeLabel: formatRelTime(lp.created_at)
    }));

  const totalHugs = db.prepare("SELECT COALESCE(SUM(reactions), 0) AS s FROM posts WHERE type = 'vent'").get().s;
  const guideCount = db.prepare("SELECT COUNT(*) AS c FROM posts WHERE type = 'guide'").get().c;
  const visits = Number(getKV('visits', '128'));
  const settings = JSON.parse(getKV('settings', '{}'));

  return {
    stats: { visits, totalHugs, guideCount, ventCount: vents.length, longCount: longPosts.length + stories.length },
    vents,
    guides,
    stories,
    longPosts,
    settings
  };
}

// ---------------------------------------------------------------------------
// HTTP Request Router
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    const method = req.method.toUpperCase();

    // --- Public API ---
    if (pathname === '/api/bootstrap' && method === 'GET') {
      const cookies = parseCookies(req);
      let extraHeaders = {};
      if (!cookies.gs_visited) {
        const nextVisits = Number(getKV('visits', '128')) + 1;
        setKV('visits', String(nextVisits));
        extraHeaders['Set-Cookie'] = 'gs_visited=1; Path=/; Max-Age=43200; SameSite=Lax';
      }
      return sendJson(res, 200, loadPublicData(), extraHeaders);
    }

    if (pathname === '/api/posts' && method === 'POST') {
      const ip = getClientIp(req);
      if (!checkRateLimit(`post:${ip}`, 5, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: '发言太频繁啦，休息几分钟再发吧' });
      }
      const body = await readJsonBody(req);
      const type = body.type === 'guide' ? 'guide' : 'vent';
      const tag = type === 'guide'
        ? String(body.tag || '心态').slice(0, 12)
        : (body.tag === '困境/求助' ? '困境/求助' : '心情/生活');
      const author = String(body.author || '').trim().slice(0, 24) || '匿名同行者';
      const content = String(body.content || '').trim().slice(0, 800);
      const rawImgs = Array.isArray(body.images) && body.images.length
        ? body.images.slice(0, 3)
        : (body.imageData ? [body.imageData] : []);
      if (!content && rawImgs.length === 0) {
        return sendJson(res, 400, { error: '写点文字或配一张图再发布吧' });
      }
      if (containsSpam(content) || containsSpam(author)) {
        return sendJson(res, 400, { error: '内容触发了防广告过滤，请调整后再试' });
      }
      const savedUrls = [];
      rawImgs.forEach(d => {
        const u = saveBase64Image(d);
        if (u) savedUrls.push(u);
      });
      const storedImgVal = savedUrls.length > 1 ? JSON.stringify(savedUrls) : (savedUrls[0] || '');
      const now = Date.now();
      const result = db
        .prepare(
          'INSERT INTO posts (type, tag, author, content, image_url, reactions, ip, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)'
        )
        .run(type, tag, author, content || (type === 'vent' ? '分享了一张此刻的照片' : '分享了一张实用配图'), storedImgVal, ip, now);

      return sendJson(res, 201, {
        id: Number(result.lastInsertRowid),
        type,
        tag,
        author,
        content: content || (type === 'vent' ? '分享了一张此刻的照片' : '分享了一张实用配图'),
        image_url: savedUrls[0] || '',
        images: savedUrls,
        reactions: 1,
        hugs: 1,
        comforts: 0,
        likes: 0,
        comments: [],
        created_at: now,
        timeLabel: '刚刚'
      });
    }

    const reactMatch = pathname.match(/^\/api\/posts\/(\d+)\/react$/);
    if (reactMatch && method === 'POST') {
      const ip = getClientIp(req);
      if (!checkRateLimit(`react:${ip}`, 60, 60 * 1000)) {
        return sendJson(res, 429, { error: '点太快啦，慢一点~' });
      }
      const id = Number(reactMatch[1]);
      const body = await readJsonBody(req).catch(() => ({}));
      const kind = body.kind === 'comfort' || body.kind === 'like' ? body.kind : 'hug';
      const exists = db.prepare('SELECT id, reactions FROM posts WHERE id = ?').get(id);
      if (!exists) return sendJson(res, 404, { error: '帖子不存在' });

      if (kind === 'hug') {
        db.prepare('UPDATE posts SET reactions = reactions + 1 WHERE id = ?').run(id);
      } else if (kind === 'comfort') {
        db.prepare(
          'INSERT INTO post_emotions (post_id, comforts, likes) VALUES (?, 1, 0) ON CONFLICT(post_id) DO UPDATE SET comforts = comforts + 1'
        ).run(id);
      } else if (kind === 'like') {
        db.prepare(
          'INSERT INTO post_emotions (post_id, comforts, likes) VALUES (?, 0, 1) ON CONFLICT(post_id) DO UPDATE SET likes = likes + 1'
        ).run(id);
      }
      const pRow = db.prepare('SELECT id, reactions FROM posts WHERE id = ?').get(id);
      const eRow = db.prepare('SELECT comforts, likes FROM post_emotions WHERE post_id = ?').get(id) || { comforts: 0, likes: 0 };
      return sendJson(res, 200, {
        id: pRow.id,
        reactions: pRow.reactions,
        hugs: pRow.reactions,
        comforts: eRow.comforts,
        likes: eRow.likes
      });
    }

    const commentMatch = pathname.match(/^\/api\/posts\/(\d+)\/comments$/);
    if (commentMatch && method === 'POST') {
      const ip = getClientIp(req);
      if (!checkRateLimit(`comment:${ip}`, 10, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: '评论太频繁啦，稍等几分钟再发吧' });
      }
      const postId = Number(commentMatch[1]);
      const exists = db.prepare('SELECT id FROM posts WHERE id = ?').get(postId);
      if (!exists) return sendJson(res, 404, { error: '树洞不存在' });

      const body = await readJsonBody(req, 10 * 1024 * 1024);
      const content = String(body.content || '').trim().slice(0, 400);
      const images = Array.isArray(body.images) ? body.images.slice(0, 3) : [];
      if (!content && images.length === 0) {
        return sendJson(res, 400, { error: '写点文字、点个表情或配张图再发送吧' });
      }
      if (containsSpam(content)) {
        return sendJson(res, 400, { error: '内容触发了防广告过滤，请调整后再试' });
      }
      const savedUrls = [];
      images.forEach(d => {
        const u = saveBase64Image(d);
        if (u) savedUrls.push(u);
      });
      const now = Date.now();
      const author = '匿名同行者';
      const ins = db
        .prepare('INSERT INTO comments (post_id, author, content, images_json, ip, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(postId, author, content, JSON.stringify(savedUrls), ip, now);

      return sendJson(res, 201, {
        id: Number(ins.lastInsertRowid),
        post_id: postId,
        author,
        content,
        images: savedUrls,
        timeLabel: '刚刚'
      });
    }

    if (pathname === '/api/long-posts' && method === 'POST') {
      const ip = getClientIp(req);
      if (!checkRateLimit(`long:${ip}`, 3, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: '发布长文太频繁啦，稍后再试吧' });
      }
      const body = await readJsonBody(req, 15 * 1024 * 1024);
      const author = String(body.author || '').trim().slice(0, 24) || '匿名作者';
      const title = String(body.title || '').trim().slice(0, 60);
      const content = String(body.content || '').trim().slice(0, 5000);
      if (!title || !content) {
        return sendJson(res, 400, { error: '长文需要填写标题和正文哦' });
      }
      if (containsSpam(title) || containsSpam(content) || containsSpam(author)) {
        return sendJson(res, 400, { error: '内容触发了防广告过滤，请调整后再试' });
      }
      const savedImages = [];
      if (Array.isArray(body.images)) {
        body.images.slice(0, 9).forEach(dataUrl => {
          const saved = saveBase64Image(dataUrl);
          if (saved) savedImages.push(saved);
        });
      }
      const now = Date.now();
      const result = db
        .prepare('INSERT INTO long_posts (author, title, content, images_json, reactions, ip, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)')
        .run(author, title, content, JSON.stringify(savedImages), ip, now);

      return sendJson(res, 201, {
        id: Number(result.lastInsertRowid),
        author,
        title,
        content,
        images: savedImages,
        reactions: 1,
        created_at: now,
        timeLabel: '刚刚'
      });
    }

    const reactLongMatch = pathname.match(/^\/api\/long-posts\/(\d+)\/react$/);
    if (reactLongMatch && method === 'POST') {
      const id = Number(reactLongMatch[1]);
      db.prepare('UPDATE long_posts SET reactions = reactions + 1 WHERE id = ?').run(id);
      const row = db.prepare('SELECT id, reactions FROM long_posts WHERE id = ?').get(id);
      if (!row) return sendJson(res, 404, { error: '长文不存在' });
      return sendJson(res, 200, row);
    }

    // --- Admin API ---
    if (pathname === '/api/admin/login' && method === 'POST') {
      const body = await readJsonBody(req);
      if (String(body.password || '') !== ADMIN_PASSWORD) {
        return sendJson(res, 401, { error: '密码不正确' });
      }
      const token = crypto.randomBytes(24).toString('hex');
      sessions.add(token);
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': `gs_admin=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800` }
      );
    }

    if (pathname === '/api/admin/logout' && method === 'POST') {
      const cookies = parseCookies(req);
      if (cookies.gs_admin) sessions.delete(cookies.gs_admin);
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': 'gs_admin=; Path=/; HttpOnly; Max-Age=0' }
      );
    }

    if (pathname.startsWith('/api/admin/')) {
      if (!isAdmin(req)) {
        return sendJson(res, 401, { error: '请先登录管理后台' });
      }

      if (pathname === '/api/admin/overview' && method === 'GET') {
        return sendJson(res, 200, loadPublicData());
      }

      const delPostMatch = pathname.match(/^\/api\/admin\/posts\/(\d+)$/);
      if (delPostMatch && method === 'DELETE') {
        const id = Number(delPostMatch[1]);
        db.prepare('DELETE FROM posts WHERE id = ?').run(id);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/stories' && method === 'POST') {
        const body = await readJsonBody(req, 18 * 1024 * 1024);
        const dayLabel = String(body.day_label || '').trim();
        const title = String(body.title || '').trim();
        const storyBody = String(body.body || '').trim();
        if (!dayLabel || !title || !storyBody) {
          return sendJson(res, 400, { error: '时间标签、标题和正文不能为空' });
        }
        const quote = String(body.quote || '').trim();
        const gridCols = Number(body.grid_cols) === 2 ? 2 : 3;
        const heroCaption = String(body.hero_caption || '').trim();
        let heroImage = String(body.hero_image || '').trim();
        if (body.heroImageData) {
          heroImage = saveBase64Image(body.heroImageData);
        }

        const finalImages = [];
        if (Array.isArray(body.existingImages)) {
          body.existingImages.forEach(item => {
            if (item && item.url) finalImages.push({ url: String(item.url), caption: String(item.caption || '') });
          });
        }
        if (Array.isArray(body.newImages)) {
          body.newImages.forEach(item => {
            if (item && item.data) {
              const saved = saveBase64Image(item.data);
              if (saved) finalImages.push({ url: saved, caption: String(item.caption || '') });
            }
          });
        }

        if (body.id) {
          db.prepare(
            `UPDATE stories
             SET day_label = ?, title = ?, body = ?, quote = ?, hero_image = ?, hero_caption = ?, images_json = ?, grid_cols = ?, sort_order = ?
             WHERE id = ?`
          ).run(
            dayLabel,
            title,
            storyBody,
            quote,
            heroImage,
            heroCaption,
            JSON.stringify(finalImages),
            gridCols,
            Number(body.sort_order) || 0,
            Number(body.id)
          );
          return sendJson(res, 200, { ok: true, id: Number(body.id) });
        } else {
          const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM stories').get().m;
          const resInsert = db
            .prepare(
              `INSERT INTO stories
                (day_label, title, body, quote, hero_image, hero_caption, images_json, grid_cols, sort_order, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              dayLabel,
              title,
              storyBody,
              quote,
              heroImage,
              heroCaption,
              JSON.stringify(finalImages),
              gridCols,
              Number(body.sort_order) || maxOrder + 1,
              Date.now()
            );
          return sendJson(res, 201, { ok: true, id: Number(resInsert.lastInsertRowid) });
        }
      }

      const delStoryMatch = pathname.match(/^\/api\/admin\/stories\/(\d+)$/);
      if (delStoryMatch && method === 'DELETE') {
        db.prepare('DELETE FROM stories WHERE id = ?').run(Number(delStoryMatch[1]));
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/settings' && method === 'PUT') {
        const body = await readJsonBody(req);
        const current = JSON.parse(getKV('settings', '{}'));
        let tipQrImage = current.tipQrImage || '';
        if (body.clearTipQr) tipQrImage = '';
        if (body.tipQrImageData) tipQrImage = saveBase64Image(body.tipQrImageData);

        const next = {
          contactEmail: String(body.contactEmail ?? current.contactEmail ?? '').trim(),
          contactXhs: String(body.contactXhs ?? current.contactXhs ?? '').trim(),
          contactWechat: String(body.contactWechat ?? current.contactWechat ?? '').trim(),
          tipNote: String(body.tipNote ?? current.tipNote ?? '').trim(),
          tipQrImage
        };
        setKV('settings', JSON.stringify(next));
        return sendJson(res, 200, { ok: true, settings: next });
      }
    }

    // --- Static Files ---
    if (pathname === '/' || pathname === '/index.html') {
      return serveStaticFile(res, path.join(PUBLIC_DIR, 'index.html'));
    }
    if (pathname === '/admin' || pathname === '/admin/') {
      return serveStaticFile(res, path.join(PUBLIC_DIR, 'admin.html'));
    }
    if (pathname.startsWith('/assets/')) {
      const safe = path.normalize(pathname.slice('/assets/'.length)).replace(/^(\.\.[/\\])+/, '');
      return serveStaticFile(res, path.join(ASSETS_DIR, safe));
    }
    if (pathname.startsWith('/uploads/')) {
      const safe = path.normalize(pathname.slice('/uploads/'.length)).replace(/^(\.\.[/\\])+/, '');
      return serveStaticFile(res, path.join(UPLOADS_DIR, safe));
    }
    const pubSafe = path.normalize(pathname.slice(1)).replace(/^(\.\.[/\\])+/, '');
    return serveStaticFile(res, path.join(PUBLIC_DIR, pubSafe));
  } catch (err) {
    console.error('[GapShore Error]', err);
    return sendJson(res, 500, { error: err.message || '服务器开小差了，请稍后再试' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`GapShore server running at http://localhost:${PORT}`);
  console.log(`Admin portal: http://localhost:${PORT}/admin (password: ${ADMIN_PASSWORD})`);
});
