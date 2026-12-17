const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');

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

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJson(filename, fallback) {
  ensureDir();
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) {
    writeJson(filename, fallback);
    return structuredClone(fallback);
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return structuredClone(fallback);
  }
}

function writeJson(filename, data) {
  ensureDir();
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getSettings() {
  const saved = readJson('settings.json', DEFAULT_SETTINGS);
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    sectionOrder: {
      ...DEFAULT_SETTINGS.sectionOrder,
      ...(saved.sectionOrder || {})
    }
  };
}

function saveSettings(partial) {
  const current = getSettings();
  const next = {
    ...current,
    ...partial,
    sectionOrder: {
      ...current.sectionOrder,
      ...(partial.sectionOrder || {})
    }
  };
  writeJson('settings.json', next);
  return next;
}

function getList(name) {
  return readJson(`${name}.json`, []);
}

function saveList(name, list) {
  writeJson(`${name}.json`, list);
  return list;
}

module.exports = {
  getSettings,
  saveSettings,
  getList,
  saveList,
  DEFAULT_REGULAR_VIDEOS,
  DEFAULT_LITE_VIDEOS,
  DEFAULT_LITE10_VIDEOS
};
