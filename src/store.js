const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');

const UPSTASH_URL = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
const UPSTASH_TOKEN = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
const KEY_PREFIX = (process.env.UPSTASH_KEY_PREFIX || 'quy99:').trim();
const USE_UPSTASH = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

const DEFAULT_SETTINGS = {
  mailReadMode: 'OAuth2',
  enablePasswordProtection: false,
  password: '123459',
  icloudAccount: '',
  icloudPassword: '',
  showVideoList: true,
  showRegularVideo: true,
  showLiteVideo: true,
  showAccountInfo: true,
  showRandomEmail: true,
  showICloudInfo: true,
  showLinkGroup: true,
  sectionOrder: {
    AccountInfo: 1,
    VideoList: 2,
    RandomEmail: 3,
    ICloudInfo: 4,
    LinkGroup: 5
  }
};

const DEFAULT_REGULAR_VIDEOS = [
  'https://vm.tiktok.com/ZSVHjQayy/'
];

const DEFAULT_LITE_VIDEOS = [
  'https://vm.tiktok.com/ZSVHjDgYg/'
];

const DEFAULT_LITE10_VIDEOS = [
  'https://lite.tiktok.com/t/ZSBBJbwQ7/'
];

function getStorageMode() {
  return USE_UPSTASH ? 'upstash' : 'local';
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readLocalJson(filename, fallback) {
  ensureDir();
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) {
    writeLocalJson(filename, fallback);
    return structuredClone(fallback);
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return structuredClone(fallback);
  }
}

function writeLocalJson(filename, data) {
  ensureDir();
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

async function upstashCommand(command) {
  const res = await fetch(UPSTASH_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(command)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Upstash HTTP ${res.status}: ${errText}`);
  }

  const data = await res.json();
  if (data.error) {
    throw new Error(`Upstash error: ${data.error}`);
  }
  return data.result;
}

async function readKey(name, fallback) {
  if (!USE_UPSTASH) {
    return readLocalJson(`${name}.json`, fallback);
  }
  const raw = await upstashCommand(['GET', `${KEY_PREFIX}${name}`]);
  if (raw === null || raw === undefined) {
    return structuredClone(fallback);
  }
  try {
    return JSON.parse(raw);
  } catch {
    return structuredClone(fallback);
  }
}

async function writeKey(name, data) {
  if (!USE_UPSTASH) {
    writeLocalJson(`${name}.json`, data);
    return;
  }
  await upstashCommand(['SET', `${KEY_PREFIX}${name}`, JSON.stringify(data)]);
}

async function getSettings() {
  const saved = await readKey('settings', DEFAULT_SETTINGS);
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    sectionOrder: {
      ...DEFAULT_SETTINGS.sectionOrder,
      ...(saved.sectionOrder || {})
    }
  };
}

async function saveSettings(partial) {
  const current = await getSettings();
  const next = {
    ...current,
    ...partial,
    sectionOrder: {
      ...current.sectionOrder,
      ...(partial.sectionOrder || {})
    }
  };
  await writeKey('settings', next);
  return next;
}

async function getList(name) {
  const data = await readKey(name, []);
  return Array.isArray(data) ? data : [];
}

async function saveList(name, list) {
  await writeKey(name, list);
  return list;
}

module.exports = {
  getStorageMode,
  getSettings,
  saveSettings,
  getList,
  saveList,
  DEFAULT_REGULAR_VIDEOS,
  DEFAULT_LITE_VIDEOS,
  DEFAULT_LITE10_VIDEOS
};
