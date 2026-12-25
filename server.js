const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL } = require('node:url');

const store = require('./src/store');
const { generateTotp } = require('./src/totp');
const { generateQuickEmail, analyzeAccountParts, fetchMailCode } = require('./src/mail');
const views = require('./src/views');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const sessions = new Map();

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

function getOrCreateSession(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  let sid = cookies['.ZzzcPro.Session'];
  if (!sid || !sessions.has(sid)) {
    sid = crypto.randomBytes(24).toString('hex');
    sessions.set(sid, {
      authenticated: false,
      currentAccount: null,
      kichdiemAccount: null,
      alert: null
    });
    res.setHeader(
      'Set-Cookie',
      `.ZzzcPro.Session=${encodeURIComponent(sid)}; Max-Age=864000; Path=/; HttpOnly; SameSite=Lax`
    );
  }
  return sessions.get(sid);
}

function popAlert(session) {
  const alert = session.alert;
  session.alert = null;
  return alert;
}

function sendHtml(res, html, statusCode = 200) {
  res.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

function sendJson(res, data, statusCode = 200) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

function readRequestBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseFormBody(raw) {
  const params = new URLSearchParams(raw);
  const obj = {};
  for (const [k, v] of params.entries()) {
    obj[k] = v;
  }
  return obj;
}

function serveStatic(reqPath, res) {
  if (reqPath === '/ZZZC_PRO.styles.css') {
    res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
    res.end('');
    return true;
  }

  const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safeRel);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    return false;
  }
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    return false;
  }

  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
  return true;
}

function requireAuth(settings, session, res) {
  if (settings.enablePasswordProtection && !session.authenticated) {
    redirect(res, '/Login');
    return false;
  }
  return true;
}

function parseLines(raw) {
  return String(raw || '')
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);
}

function pickRandom(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method.toUpperCase();

  if (method === 'GET' && pathname === '/health') {
    return sendJson(res, { ok: true, storage: store.getStorageMode() });
  }

  if (method === 'GET' && serveStatic(pathname, res)) {
    return;
  }

  const session = getOrCreateSession(req, res);
  const settings = await store.getSettings();

  // Auth routes
  if (pathname === '/Login') {
    if (method === 'GET') {
      if (!settings.enablePasswordProtection || session.authenticated) {
        session.authenticated = true;
        return redirect(res, '/');
      }
      return sendHtml(res, views.renderLoginPage({}));
    }
    if (method === 'POST') {
      const form = parseFormBody(await readRequestBody(req));
      if (form.password === settings.password) {
        session.authenticated = true;
        return redirect(res, '/');
      }
      return sendHtml(
        res,
        views.renderLoginPage({ error: 'Mật khẩu không chính xác!', shake: true }),
        401
      );
    }
  }

  if (pathname === '/Login/Logout' && (method === 'POST' || method === 'GET')) {
    session.authenticated = false;
    session.currentAccount = null;
    session.kichdiemAccount = null;
    return redirect(res, '/Login');
  }

  // Protected pages & APIs
  if (pathname === '/' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const [linkGroups, kichdiemList] = await Promise.all([
      store.getList('linkgroups'),
      store.getList('kichdiem')
    ]);
    return sendHtml(
      res,
      views.renderHomePage({
        settings,
        currentAccount: session.currentAccount,
        kichdiemAccount: session.kichdiemAccount,
        kichdiemPoolCount: kichdiemList.length,
        randomEmail: generateQuickEmail(settings.mailReadMode),
        linkGroups,
        alert: popAlert(session)
      })
    );
  }

  // Settings
  if (pathname === '/Settings' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    return sendHtml(res, views.renderSettingsPage({ settings, alert: popAlert(session) }));
  }

  if (pathname === '/Settings/SaveMailSettings' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    await store.saveSettings({ mailReadMode: form.MailReadMode || 'OAuth2' });
    session.alert = { type: 'success', message: 'Đã lưu cài đặt đọc mail!' };
    return redirect(res, '/Settings');
  }

  if (pathname === '/Settings/SavePassSettings' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const enabled = form.EnablePasswordProtection === 'true';
    const next = { enablePasswordProtection: enabled };
    if (form.Password && form.Password.trim() !== '') {
      next.password = form.Password.trim();
    }
    await store.saveSettings(next);
    if (enabled) {
      session.authenticated = true;
    }
    session.alert = { type: 'success', message: 'Đã lưu cài đặt bảo vệ bằng mật khẩu!' };
    return redirect(res, '/Settings');
  }

  if (pathname === '/Settings/SaveICloud' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    await store.saveSettings({
      icloudAccount: (form.account || '').trim(),
      icloudPassword: (form.password || '').trim()
    });
    session.alert = { type: 'success', message: 'Đã lưu thông tin iCloud!' };
    return redirect(res, '/Settings');
  }

  if (pathname === '/Settings/SaveDisplaySettings' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    await store.saveSettings({
      showVideoList: form.ShowVideoList === 'true',
      showRegularVideo: form.ShowRegularVideo === 'true',
      showLiteVideo: form.ShowLiteVideo === 'true',
      showAccountInfo: form.ShowAccountInfo === 'true',
      showRandomEmail: form.ShowRandomEmail === 'true',
      showICloudInfo: form.ShowICloudInfo === 'true',
      showLinkGroup: form.ShowLinkGroup === 'true',
      sectionOrder: {
        VideoList: Number(form.VideoListOrder || 2),
        AccountInfo: Number(form.AccountInfoOrder || 1),
        RandomEmail: Number(form.RandomEmailOrder || 3),
        ICloudInfo: Number(form.ICloudInfoOrder || 4),
        LinkGroup: Number(form.LinkGroupOrder || 5)
      }
    });
    session.alert = { type: 'success', message: 'Đã lưu cài đặt hiển thị!' };
    return redirect(res, '/Settings');
  }

  // Video routes
  if (pathname === '/Video/AddVideo' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    return sendHtml(
      res,
      views.renderAddVideoPage({ videos: await store.getList('videos'), alert: popAlert(session) })
    );
  }

  if (pathname === '/Video/SaveVideos' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const rawUrls = String(form.videos || '').split(/\r?\n/);
    const rawNotes = String(form.notes || '').split(/\r?\n/);
    const newItems = [];
    for (let i = 0; i < rawUrls.length; i++) {
      const urlVal = rawUrls[i].trim();
      if (!urlVal) continue;
      const noteVal = (rawNotes[i] || '').trim();
      newItems.push({ url: urlVal, note: noteVal });
    }
    const list = await store.getList('videos');
    list.push(...newItems);
    await store.saveList('videos', list);
    session.alert = { type: 'success', message: `Đã lưu ${newItems.length} link Điểm danh heo!` };
    return redirect(res, '/Video/AddVideo');
  }

  if (pathname === '/Video/UpdateVideo' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const idx = Number(form.index);
    const urlVal = (form.url || '').trim();
    const noteVal = (form.note || '').trim();
    const list = await store.getList('videos');
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length && urlVal) {
      list[idx] = { url: urlVal, note: noteVal };
      await store.saveList('videos', list);
      session.alert = { type: 'success', message: 'Đã cập nhật link Điểm danh heo!' };
    }
    return redirect(res, '/Video/AddVideo');
  }

  if (pathname === '/Video/DeleteVideo' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const idx = Number(url.searchParams.get('index'));
    const list = await store.getList('videos');
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length) {
      list.splice(idx, 1);
      await store.saveList('videos', list);
    }
    return redirect(res, '/Video/AddVideo');
  }

  if (pathname === '/Video/DeleteAllVideos' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    await store.saveList('videos', []);
    session.alert = { type: 'success', message: 'Đã xoá tất cả link Điểm danh heo!' };
    return redirect(res, '/Video/AddVideo');
  }

  // Link routes
  if (pathname === '/Link/AddLink' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    return sendHtml(
      res,
      views.renderAddLinkPage({ links: await store.getList('links'), alert: popAlert(session) })
    );
  }

  if (pathname === '/Link/SaveLink' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const rawUrls = String(form.link || '').split(/\r?\n/);
    const rawNotes = String(form.notes || '').split(/\r?\n/);
    const newItems = [];
    for (let i = 0; i < rawUrls.length; i++) {
      const urlVal = rawUrls[i].trim();
      if (!urlVal) continue;
      const noteVal = (rawNotes[i] || '').trim();
      newItems.push({ url: urlVal, note: noteVal });
    }
    if (newItems.length > 0) {
      const list = await store.getList('links');
      list.push(...newItems);
      await store.saveList('links', list);
      session.alert = { type: 'success', message: `Đã lưu ${newItems.length} link!` };
    }
    return redirect(res, '/Link/AddLink');
  }

  if (pathname === '/Link/UpdateLink' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const idx = Number(form.index);
    const urlVal = (form.url || '').trim();
    const noteVal = (form.note || '').trim();
    const list = await store.getList('links');
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length && urlVal) {
      list[idx] = { url: urlVal, note: noteVal };
      await store.saveList('links', list);
      session.alert = { type: 'success', message: 'Đã cập nhật link!' };
    }
    return redirect(res, '/Link/AddLink');
  }

  if (pathname === '/Link/DeleteLink' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const idx = Number(url.searchParams.get('index'));
    const list = await store.getList('links');
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length) {
      list.splice(idx, 1);
      await store.saveList('links', list);
    }
    return redirect(res, '/Link/AddLink');
  }

  if (pathname === '/Link/DeleteAllLinks' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    await store.saveList('links', []);
    session.alert = { type: 'success', message: 'Đã xoá tất cả link!' };
    return redirect(res, '/Link/AddLink');
  }

  // Account routes
  if (pathname === '/Account/AddAccount' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    return sendHtml(
      res,
      views.renderAddAccountPage({ accounts: await store.getList('accounts'), alert: popAlert(session) })
    );
  }

  if (pathname === '/Account/SaveAccounts' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const items = parseLines(form.accounts);
    const list = await store.getList('accounts');
    list.push(...items);
    await store.saveList('accounts', list);
    session.alert = { type: 'success', message: `Đã lưu ${items.length} tài khoản!` };
    return redirect(res, '/Account/AddAccount');
  }

  if (pathname === '/Account/DeleteAccount' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const idx = Number(url.searchParams.get('index'));
    const list = await store.getList('accounts');
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length) {
      list.splice(idx, 1);
      await store.saveList('accounts', list);
    }
    return redirect(res, '/Account/AddAccount');
  }

  // LinkGroup routes
  if (pathname === '/LinkGroup/AddLinkGroup' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    return sendHtml(
      res,
      views.renderAddLinkGroupPage({ linkGroups: await store.getList('linkgroups'), alert: popAlert(session) })
    );
  }

  if (pathname === '/LinkGroup/SaveLinkGroup' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const items = parseLines(form.links);
    const list = await store.getList('linkgroups');
    list.push(...items);
    await store.saveList('linkgroups', list);
    session.alert = { type: 'success', message: `Đã lưu ${items.length} link nhóm!` };
    return redirect(res, '/LinkGroup/AddLinkGroup');
  }

  if (pathname === '/LinkGroup/UpdateLinkGroup' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const idx = Number(form.index);
    const list = await store.getList('linkgroups');
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length && form.value && form.value.trim()) {
      list[idx] = form.value.trim();
      await store.saveList('linkgroups', list);
      session.alert = { type: 'success', message: 'Đã cập nhật link nhóm!' };
    }
    return redirect(res, '/LinkGroup/AddLinkGroup');
  }

  if (pathname === '/LinkGroup/DeleteLinkGroup' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const idx = Number(url.searchParams.get('index'));
    const list = await store.getList('linkgroups');
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length) {
      list.splice(idx, 1);
      await store.saveList('linkgroups', list);
    }
    return redirect(res, '/LinkGroup/AddLinkGroup');
  }

  if (pathname === '/LinkGroup/DeleteAllLinkGroups' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    await store.saveList('linkgroups', []);
    session.alert = { type: 'success', message: 'Đã xoá tất cả link nhóm!' };
    return redirect(res, '/LinkGroup/AddLinkGroup');
  }

  // Kichdiem routes
  if (pathname === '/Kichdiem' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    return sendHtml(
      res,
      views.renderKichdiemPage({ accounts: await store.getList('kichdiem'), alert: popAlert(session) })
    );
  }

  if (pathname === '/Kichdiem/SaveAccounts' && method === 'POST') {
    if (!requireAuth(settings, session, res)) return;
    const form = parseFormBody(await readRequestBody(req));
    const items = parseLines(form.accounts);
    const list = await store.getList('kichdiem');
    list.push(...items);
    await store.saveList('kichdiem', list);
    session.alert = { type: 'success', message: `Đã lưu ${items.length} tài khoản kích điểm!` };
    return redirect(res, '/Kichdiem');
  }

  if (pathname === '/Kichdiem/DeleteAccount' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const idx = Number(url.searchParams.get('index'));
    const list = await store.getList('kichdiem');
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length) {
      list.splice(idx, 1);
      await store.saveList('kichdiem', list);
    }
    return redirect(res, '/Kichdiem');
  }

  // Home action endpoints
  if (pathname === '/Home/GetAccount' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const accounts = await store.getList('accounts');
    if (accounts.length === 0) {
      session.alert = { type: 'error', message: 'Kho tài khoản đang trống. Vui lòng thêm tài khoản trong Settings!' };
      return redirect(res, '/');
    }
    session.currentAccount = accounts.shift();
    await store.saveList('accounts', accounts);
    return redirect(res, '/');
  }

  if (pathname === '/Home/GetKichDiem' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const pool = await store.getList('kichdiem');
    if (pool.length === 0) {
      session.alert = { type: 'error', message: 'Kho tài khoản kích điểm đang trống!' };
      return redirect(res, '/');
    }
    session.kichdiemAccount = pool.shift();
    await store.saveList('kichdiem', pool);
    return redirect(res, '/');
  }

  if (pathname === '/Home/GetVideoFromFile' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const videos = await store.getList('videos');
    if (videos.length === 0) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Không có video nào trong file.');
      return;
    }
    const picked = pickRandom(videos);
    const targetUrl = typeof picked === 'string' ? picked : picked?.url;
    if (!targetUrl) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Không có video nào trong file.');
      return;
    }
    return redirect(res, targetUrl);
  }

  if (pathname === '/Home/GetRandomVideo' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    const type = (url.searchParams.get('type') || 'regular').toLowerCase();
    const target = type === 'lite'
      ? pickRandom(store.DEFAULT_LITE_VIDEOS)
      : pickRandom(store.DEFAULT_REGULAR_VIDEOS);
    return redirect(res, target);
  }

  if (pathname === '/Home/GetRandomVideo10' && method === 'GET') {
    if (!requireAuth(settings, session, res)) return;
    return redirect(res, pickRandom(store.DEFAULT_LITE10_VIDEOS));
  }

  if (pathname === '/Home/GetOtp' && method === 'GET') {
    const secret = url.searchParams.get('secret') || '';
    return sendJson(res, generateTotp(secret));
  }

  if (pathname === '/Home/AnalyzeAccountData' && method === 'POST') {
    const raw = await readRequestBody(req);
    let parsed = [];
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = [];
    }
    return sendJson(res, analyzeAccountParts(parsed));
  }

  if (pathname === '/Home/GetCode' && method === 'POST') {
    const raw = await readRequestBody(req);
    let payload = {};
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = {};
    }
    const result = await fetchMailCode(payload, settings.mailReadMode);
    return sendJson(res, result);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch(err => {
    console.error('Request error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Internal Server Error');
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://0.0.0.0:${PORT}`);
});
