/**
 * DANVERS JARVIS — Windows PC & Antigravity Agent Daemon
 * Features:
 * - Outbound-only authenticated HTTPS bridge to Control Plane (/api/jarvis/workers/pc-bridge)
 * - Full Windows PC drive/directory/file discovery & reading (with SSH key blocking & secret redaction)
 * - Google Antigravity IDE integration (skills, workspaces, launch-with-folder)
 * - Desktop Application Launcher ("buka aplikasi X", "open Chrome", Start Menu shortcuts)
 * - Autonomous Windows task pickup & local Ollama inference reporting (/api/jarvis/workers/report)
 */

import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawn, execFile, execFileSync } from 'child_process';

const CONFIG_PATH = path.resolve(process.cwd(), 'data', 'jarvis', 'windows_worker_config.json');

if (!fs.existsSync(CONFIG_PATH)) {
  console.error('[FATAL] Configuration file not found at:', CONFIG_PATH);
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
const controlUrl = (process.env.JARVIS_CONTROL_URL || config.controlUrl || '').replace(/\/+$/, '');
const { workerId, workerToken } = config;
const POLL_INTERVAL_MS = 1500;
const TELEMETRY_REFRESH_MS = 60000;

if (!workerId || !workerToken || !controlUrl) {
  console.error('[FATAL] Invalid configuration. Missing controlUrl, workerId, or workerToken.');
  process.exit(1);
}

const FORBIDDEN_SECRET_KEYS = new Set(['id_rsa', 'id_ed25519', 'id_ecdsa']);
const SKIP_RECURSE_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.turbo',
  '$recycle.bin',
  'system volume information',
  'windows'
]);

function redactSecrets(content) {
  if (!content || typeof content !== 'string') return content;
  return content
    .replace(/Bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.?[A-Za-z0-9\-_=]*/gi, 'Bearer [REDACTED_JWT]')
    .replace(/sk-[A-Za-z0-9]{20,}/g, 'sk-[REDACTED_KEY]')
    .replace(/AIzaSy[A-Za-z0-9_-]{33}/g, 'AIzaSy[REDACTED_GEMINI_KEY]')
    .replace(/(password\s*[:=]\s*['"]?)[^'"\s\n]+/gi, '$1[REDACTED_PASSWORD]')
    .replace(/(secret\s*[:=]\s*['"]?)[^'"\s\n]+/gi, '$1[REDACTED_SECRET]')
    .replace(/-----BEGIN [A-Z ]+ PRIVATE KEY-----[\s\S]*?-----END [A-Z ]+ PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]');
}

function discoverDrives() {
  const drives = [];
  for (let code = 67; code <= 90; code++) {
    const letter = String.fromCharCode(code);
    const root = `${letter}:\\`;
    try {
      if (fs.existsSync(root)) {
        let totalBytes = 0;
        let freeBytes = 0;
        try {
          const stat = fs.statfsSync(root);
          totalBytes = Number(stat.bsize) * Number(stat.blocks);
          freeBytes = Number(stat.bsize) * Number(stat.bavail);
        } catch {
          // Drive exists but statfs unsupported or unready
        }
        drives.push({ name: root, totalBytes, freeBytes });
      }
    } catch {
      // Ignore unavailable/unmounted drive letters
    }
  }
  return drives;
}

function discoverAntigravity() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const exePath = path.join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe');
  const dataDir = path.join(os.homedir(), '.gemini', 'antigravity');
  const installed = fs.existsSync(exePath);

  const skillSet = new Set();
  const skillDirs = [
    path.join(dataDir, 'builtin', 'skills'),
    path.join(dataDir, 'skills')
  ];

  for (const dir of skillDirs) {
    try {
      if (fs.existsSync(dir)) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (entry.isDirectory()) skillSet.add(entry.name);
        }
      }
    } catch {}
  }

  const candidateWorkspaces = [
    'D:\\Danvers',
    'D:\\Danvers\\jarvis-os',
    'D:\\Danvers\\workspaces\\disposable-e2e-project',
    path.join(os.homedir(), 'Downloads', 'workspace', 'TATALORA'),
    'D:\\Dcode',
    'D:\\SweetCraft',
    'D:\\HomeHaven',
    'D:\\workspace',
    path.join(os.homedir(), 'Desktop')
  ];

  const recentWorkspaces = candidateWorkspaces.filter(p => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  });

  return {
    installed,
    exePath,
    dataDir,
    skillsCount: skillSet.size,
    skills: Array.from(skillSet).sort(),
    recentWorkspaces
  };
}

function scanStartMenuShortcuts(dir, category = 'Desktop App', depth = 0, out = []) {
  if (depth > 3 || !dir || !fs.existsSync(dir)) return out;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanStartMenuShortcuts(full, entry.name, depth + 1, out);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.lnk')) {
        const base = entry.name.replace(/\.lnk$/i, '');
        if (/uninstall|remove|readme|help|website|manual|updater/i.test(base)) continue;
        out.push({
          id: `app_${base.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          name: base,
          kind: 'lnk',
          targetPath: full,
          category
        });
      }
    }
  } catch {}
  return out;
}

let startAppsCache = { fetchedAt: 0, items: [] };
const START_APPS_CACHE_TTL_MS = 5 * 60 * 1000;

function discoverStartApps() {
  const now = Date.now();
  if (startAppsCache.items.length > 0 && now - startAppsCache.fetchedAt < START_APPS_CACHE_TTL_MS) {
    return startAppsCache.items;
  }

  try {
    const raw = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', 'Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress'],
      { encoding: 'utf-8', timeout: 8000, windowsHide: true }
    ).trim();

    if (!raw) return startAppsCache.items;
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
    const results = [];

    for (const item of list) {
      const name = String(item?.Name || '').trim();
      const appId = String(item?.AppID || '').trim();
      if (!name || !appId) continue;
      if (/uninstall|remove|readme|help|website|manual|updater|license/i.test(name)) continue;

      const isDrivePath = /^[a-zA-Z]:[/\\]/.test(appId);
      let kind = 'appsfolder';
      if (isDrivePath) {
        if (!fs.existsSync(appId)) continue;
        kind = appId.toLowerCase().endsWith('.lnk') ? 'lnk' : 'exe';
      }

      results.push({
        id: `app_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        name,
        kind,
        targetPath: appId,
        category: 'Start Apps'
      });
    }

    startAppsCache = { fetchedAt: now, items: results };
    return results;
  } catch {
    return startAppsCache.items;
  }
}

function discoverRobloxApps(localAppData) {
  const results = [];
  const versionsDir = path.join(localAppData, 'Roblox', 'Versions');
  if (!fs.existsSync(versionsDir)) return results;

  try {
    const dirs = fs
      .readdirSync(versionsDir, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => {
        const full = path.join(versionsDir, d.name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(full).mtimeMs;
        } catch {}
        return { full, mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    let studioFound = false;
    let playerFound = false;
    for (const dir of dirs) {
      if (!studioFound) {
        const studioExe = path.join(dir.full, 'RobloxStudioBeta.exe');
        if (fs.existsSync(studioExe)) {
          results.push({
            name: 'Roblox Studio',
            targetPath: studioExe,
            kind: 'exe',
            category: 'Game Dev'
          });
          studioFound = true;
        }
      }
      if (!playerFound) {
        const playerExe = path.join(dir.full, 'RobloxPlayerBeta.exe');
        if (fs.existsSync(playerExe)) {
          results.push({
            name: 'Roblox Player',
            targetPath: playerExe,
            kind: 'exe',
            category: 'Games'
          });
          playerFound = true;
        }
      }
      if (studioFound && playerFound) break;
    }
  } catch {}

  return results;
}

function discoverInstalledApps() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const programData = process.env.PROGRAMDATA || 'C:\\ProgramData';

  const coreApps = [
    {
      name: 'Antigravity',
      targetPath: path.join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe'),
      kind: 'exe',
      category: 'AI IDE'
    },
    {
      name: 'Visual Studio Code',
      targetPath: path.join(localAppData, 'Programs', 'Microsoft VS Code', 'Code.exe'),
      kind: 'exe',
      category: 'Development'
    },
    {
      name: 'Cursor',
      targetPath: path.join(localAppData, 'Programs', 'cursor', 'Cursor.exe'),
      kind: 'exe',
      category: 'AI IDE'
    },
    {
      name: 'Ollama',
      targetPath: path.join(localAppData, 'Programs', 'Ollama', 'ollama app.exe'),
      kind: 'exe',
      category: 'AI Runtime'
    },
    {
      name: 'Notion',
      targetPath: path.join(localAppData, 'Programs', 'Notion', 'Notion.exe'),
      kind: 'exe',
      category: 'Productivity'
    }
  ].filter(a => fs.existsSync(a.targetPath));

  const robloxApps = discoverRobloxApps(localAppData);

  const builtins = [
    { name: 'File Explorer', targetPath: 'explorer.exe', kind: 'builtin', category: 'System' },
    { name: 'Windows Terminal', targetPath: 'wt.exe', kind: 'builtin', category: 'Terminal' },
    { name: 'Notepad', targetPath: 'notepad.exe', kind: 'builtin', category: 'Utilities' },
    { name: 'Calculator', targetPath: 'calc.exe', kind: 'builtin', category: 'Utilities' },
    { name: 'Task Manager', targetPath: 'taskmgr.exe', kind: 'builtin', category: 'System' },
    { name: 'Paint', targetPath: 'mspaint.exe', kind: 'builtin', category: 'Utilities' }
  ];

  const shortcutApps = [
    ...scanStartMenuShortcuts(path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), 'User Apps'),
    ...scanStartMenuShortcuts(path.join(programData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), 'System Apps'),
    ...scanStartMenuShortcuts(path.join(os.homedir(), 'Desktop'), 'Desktop'),
    ...scanStartMenuShortcuts(path.join(os.homedir(), 'OneDrive', 'Desktop'), 'Desktop')
  ];

  const startApps = discoverStartApps();

  const merged = [];
  const seenNames = new Set();

  for (const app of [...coreApps, ...robloxApps, ...builtins, ...shortcutApps, ...startApps]) {
    const key = app.name.trim().toLowerCase();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      merged.push({
        id: app.id || `app_${key.replace(/[^a-z0-9]+/g, '_')}`,
        name: app.name,
        kind: app.kind,
        targetPath: app.targetPath,
        category: app.category || 'Desktop'
      });
    }
  }

  return merged.sort((a, b) => a.name.localeCompare(b.name));
}

function collectPcTelemetry() {
  const drives = discoverDrives();
  const antigravity = discoverAntigravity();
  const installedApps = discoverInstalledApps();

  const quickRoots = [
    ...antigravity.recentWorkspaces.map(p => ({
      name: path.basename(p) || p,
      path: p
    })),
    ...drives.map(d => ({
      name: `Drive ${d.name.replace(/\\+$/, '')}`,
      path: d.name
    }))
  ];

  const dedupRoots = [];
  const seen = new Set();
  for (const qr of quickRoots) {
    const k = qr.path.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      dedupRoots.push(qr);
    }
  }

  return {
    hostname: os.hostname(),
    username: os.userInfo().username,
    platform: process.platform,
    drives,
    antigravity,
    installedApps,
    quickRoots: dedupRoots
  };
}

let cachedTelemetry = collectPcTelemetry();

function normalizePathInput(inputPath) {
  let clean = (inputPath || 'C:\\').trim();
  if (/^[a-zA-Z]:$/.test(clean)) {
    clean = `${clean}\\`;
  }
  return path.resolve(clean);
}

function buildDirectoryItems(dirPath, rootDir, maxDepth = 1, currentDepth = 0) {
  if (currentDepth > maxDepth || !fs.existsSync(dirPath)) return [];
  const items = [];
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true }).slice(0, 300);
    for (const entry of entries) {
      const lower = entry.name.toLowerCase();
      if (FORBIDDEN_SECRET_KEYS.has(lower)) continue;
      if (currentDepth > 0 && SKIP_RECURSE_DIRS.has(lower)) continue;

      const fullPath = path.join(dirPath, entry.name);
      const relativePath = path.relative(rootDir, fullPath).replace(/\\/g, '/');

      if (entry.isDirectory()) {
        items.push({
          name: entry.name,
          relativePath,
          isDirectory: true,
          children: currentDepth < maxDepth ? buildDirectoryItems(fullPath, rootDir, maxDepth, currentDepth + 1) : undefined
        });
      } else if (entry.isFile()) {
        try {
          const stats = fs.statSync(fullPath);
          items.push({
            name: entry.name,
            relativePath,
            isDirectory: false,
            sizeBytes: stats.size,
            modifiedAt: stats.mtime.toISOString(),
            extension: path.extname(entry.name).toLowerCase()
          });
        } catch {
          // Skip locked OS file
        }
      }
    }
  } catch (err) {
    if (currentDepth > 0) {
      return [];
    }
    throw new Error(`Cannot read directory '${dirPath}': ${err.message}`);
  }

  return items.sort((a, b) => {
    if (a.isDirectory && !b.isDirectory) return -1;
    if (!a.isDirectory && b.isDirectory) return 1;
    return a.name.localeCompare(b.name);
  });
}

function listPcDirectory(targetPath, depth = 1) {
  const canonical = normalizePathInput(targetPath);
  if (!fs.existsSync(canonical)) {
    throw new Error(`Directory does not exist on Windows PC: ${canonical}`);
  }
  const items = buildDirectoryItems(canonical, canonical, depth, 0);
  return {
    path: canonical,
    items
  };
}

function readPcFile(filePath) {
  const canonical = normalizePathInput(filePath);
  const baseName = path.basename(canonical).toLowerCase();
  if (FORBIDDEN_SECRET_KEYS.has(baseName)) {
    throw new Error('Security restriction: Access to SSH private keys is denied.');
  }
  if (!fs.existsSync(canonical) || !fs.statSync(canonical).isFile()) {
    throw new Error(`File not found on Windows PC: ${canonical}`);
  }
  const stats = fs.statSync(canonical);
  if (stats.size > 512 * 1024) {
    throw new Error(`File exceeds 512 KB preview limit (${Math.round(stats.size / 1024)} KB).`);
  }
  const raw = fs.readFileSync(canonical, 'utf-8');
  return {
    path: canonical,
    sizeBytes: stats.size,
    modifiedAt: stats.mtime.toISOString(),
    content: redactSecrets(raw)
  };
}

function openInAntigravity(targetPath) {
  const agInfo = cachedTelemetry.antigravity;
  if (!agInfo.installed || !fs.existsSync(agInfo.exePath)) {
    throw new Error(`Antigravity.exe not found at ${agInfo.exePath}`);
  }
  const args = [];
  let resolvedTarget = null;
  if (targetPath && targetPath.trim()) {
    resolvedTarget = normalizePathInput(targetPath);
    if (!fs.existsSync(resolvedTarget)) {
      throw new Error(`Target folder/file does not exist on PC: ${resolvedTarget}`);
    }
    args.push(resolvedTarget);
  }
  const child = spawn(agInfo.exePath, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  });
  child.unref();

  return {
    launched: 'Antigravity',
    exePath: agInfo.exePath,
    targetPath: resolvedTarget,
    pid: child.pid || null,
    message: resolvedTarget
      ? `Opened '${resolvedTarget}' inside Google Antigravity.`
      : 'Launched Google Antigravity on Windows PC.'
  };
}

function resolveWorkspaceAlias(text) {
  const lower = text.toLowerCase();
  const explicitMatch = text.match(/([a-zA-Z]:\\[^\n"']+|[a-zA-Z]:\/[^\n"']+)/);
  if (explicitMatch) {
    const candidate = explicitMatch[1].trim().replace(/[.,;!?]+$/, '');
    if (fs.existsSync(candidate)) return candidate;
  }
  for (const ws of cachedTelemetry.antigravity.recentWorkspaces) {
    const base = path.basename(ws).toLowerCase();
    if (base && lower.includes(base)) {
      return ws;
    }
  }
  return null;
}

function launchPcApplication(rawQuery, extraArgs = [], fallbackWorkspace = '') {
  const rawText = (rawQuery || '').trim();
  const lower = rawText.toLowerCase();

  // Handle explicit Antigravity intent (with or without target folder)
  if (/\b(antigravity|agy)\b/i.test(lower)) {
    const targetFolder = resolveWorkspaceAlias(rawText) || (
      fallbackWorkspace && /^[a-zA-Z]:[/\\]/.test(fallbackWorkspace) && /folder|workspace|proyek|project|ini/i.test(lower)
        ? fallbackWorkspace
        : null
    );
    return openInAntigravity(targetFolder || undefined);
  }

  // Normalize Indonesian & English launch phrases
  let cleaned = lower
    .replace(
      /\b(tolong|minta|coba|mohon|please|pls|can|could|would|you|bisa|bantu|aku|saya|gue|gw|ku|my|me|your|mau|ingin|pengen|buka|bukain|bukakan|jalankan|jalanin|nyalakan|nyalain|hidupkan|tampilkan|open|opening|launch|launching|start|starting|run|running|aplikasi|app|apps|program|software|di|pada|ke|dari|on|in|at|to|for|the|a|an|pc|komputer|laptop|desktop|windows|sekarang|langsung|dong|ya|deh|nih|sih|nya)\b/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  // Helpful aliases
  const aliases = {
    chrome: 'Google Chrome',
    'google chrome': 'Google Chrome',
    browser: 'Google Chrome',
    vscode: 'Visual Studio Code',
    'vs code': 'Visual Studio Code',
    code: 'Visual Studio Code',
    explorer: 'File Explorer',
    'file explorer': 'File Explorer',
    folder: 'File Explorer',
    calc: 'Calculator',
    kalkulator: 'Calculator',
    notepad: 'Notepad',
    catatan: 'Notepad',
    terminal: 'Windows Terminal',
    cmd: 'Windows Terminal',
    powershell: 'Windows Terminal',
    tele: 'Telegram',
    telegram: 'Telegram',
    whatsapp: 'WhatsApp',
    wa: 'WhatsApp',
    discord: 'Discord',
    notion: 'Notion',
    cursor: 'Cursor',
    blender: 'Blender',
    capcut: 'CapCut',
    dbeaver: 'DBeaver',
    roblox: 'Roblox Studio',
    'roblox studio': 'Roblox Studio',
    'studio roblox': 'Roblox Studio',
    'roblox player': 'Roblox Player'
  };

  if (aliases[cleaned]) {
    cleaned = aliases[cleaned].toLowerCase();
  }

  const apps = cachedTelemetry.installedApps || [];
  const queryTokens = cleaned.split(' ').filter(t => t.length >= 2);
  let matched = null;

  if (cleaned.length >= 2) {
    let bestScore = 0;
    for (const app of apps) {
      const appLower = app.name.toLowerCase();
      let score = 0;
      if (appLower === cleaned) {
        score += 1000;
      } else if (appLower.startsWith(cleaned)) {
        score += 750;
      } else if (appLower.includes(cleaned)) {
        score += 500;
      }

      if (queryTokens.length > 0) {
        const appTokens = appLower.split(/[^a-z0-9]+/).filter(Boolean);
        let tokenMatches = 0;
        for (const tok of queryTokens) {
          if (appTokens.includes(tok)) {
            tokenMatches++;
            score += 120;
          } else if (appLower.includes(tok)) {
            tokenMatches++;
            score += 60;
          }
        }
        if (tokenMatches === queryTokens.length) {
          score += 300;
        }
        score -= Math.max(0, appTokens.length - tokenMatches) * 5;
      }

      if (app.kind === 'exe' || app.kind === 'lnk') {
        score += 5;
      }

      if (score >= 100 && score > bestScore) {
        bestScore = score;
        matched = app;
      }
    }
  }

  // Fallback: check if text references an existing folder/file path on PC
  if (!matched) {
    const folderTarget = resolveWorkspaceAlias(rawText);
    if (folderTarget) {
      const child = spawn('explorer.exe', [path.resolve(folderTarget)], {
        detached: true,
        stdio: 'ignore',
        windowsHide: false
      });
      child.unref();
      return {
        launched: 'File Explorer',
        targetPath: path.resolve(folderTarget),
        pid: child.pid || null,
        message: `Opened folder '${path.resolve(folderTarget)}' in Windows File Explorer.`
      };
    }

    const sampleNames = apps.slice(0, 12).map(a => a.name).join(', ');
    throw new Error(`Application matching '${rawText}' not found on PC. Available examples: ${sampleNames}`);
  }

  let child;
  if (matched.kind === 'lnk') {
    // Explorer.exe invokes Windows .lnk shortcuts safely without cmd shell
    child = spawn('explorer.exe', [matched.targetPath], {
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });
  } else if (matched.kind === 'appsfolder') {
    // Explorer shell:AppsFolder launches Microsoft Store / UWP / StartApps AUMIDs safely
    child = spawn('explorer.exe', [`shell:AppsFolder\\${matched.targetPath}`], {
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });
  } else {
    child = spawn(matched.targetPath, extraArgs, {
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });
  }
  child.unref();

  return {
    launched: matched.name,
    kind: matched.kind,
    targetPath: matched.targetPath,
    pid: child.pid || null,
    message: `Launched '${matched.name}' on Windows PC (${os.hostname()}).`
  };
}

async function workerFetch(endpoint, options = {}) {
  const url = `${controlUrl}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${workerToken}`,
    ...(options.headers || {})
  };
  return fetch(url, { ...options, headers });
}

async function reportTask(payload) {
  try {
    const res = await workerFetch('/api/jarvis/workers/report', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      console.warn(`[REPORT] HTTP ${res.status}:`, await res.text());
    }
  } catch (err) {
    console.warn('[REPORT ERROR]:', err.message);
  }
}

const activeTaskIds = new Set();

function isAppLaunchDirective(task) {
  if (task.type === 'pc_action') return true;
  const txt = `${task.title || ''} ${task.description || ''}`.trim();
  return /^(?:(?:tolong|minta\s+tolong|minta|coba|mohon|please|pls|bisa|bantu|aku\s+mau|saya\s+mau|mau)\s+)*(buka|bukain|bukakan|jalankan|jalanin|nyalakan|nyalain|hidupkan|tampilkan|open|launch|start)\b/i.test(
    txt
  );
}

async function runOllamaPrompt(prompt, model = 'qwen2.5-coder:3b') {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: redactSecrets(prompt),
        stream: false,
        options: { temperature: 0.2, num_predict: 400 }
      }),
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
    const data = await res.json();
    return {
      model,
      content: redactSecrets(data.response || ''),
      durationMs: Date.now() - start
    };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

async function executeWindowsTask(task) {
  if (activeTaskIds.has(task.id)) return;
  activeTaskIds.add(task.id);
  console.log(`\n[TASK PICKUP] ${task.id} — "${task.title}" (${task.type})`);

  try {
    await reportTask({
      taskId: task.id,
      status: 'running',
      logMessage: `Windows PC Agent (${os.hostname()}) picked up directive.`
    });

    // 1. Desktop App / Folder / Antigravity Launch Directive
    if (isAppLaunchDirective(task)) {
      const combinedQuery = `${task.title || ''} ${task.description || ''}`.trim();
      const launchRes = launchPcApplication(combinedQuery, [], task.scope?.workspaceRoot || '');
      console.log(`[LAUNCH OK] ${launchRes.message}`);

      await reportTask({
        taskId: task.id,
        status: 'succeeded',
        logMessage: launchRes.message,
        result: {
          success: true,
          summary: launchRes.message,
          proposedPlan: [
            `Application / Target: ${launchRes.launched}`,
            `Resolved Path: ${launchRes.targetPath || launchRes.exePath || 'System Built-in'}`,
            `Process ID: ${launchRes.pid ?? 'Detached'}`,
            `Executed directly on ${os.hostname()} (${os.userInfo().username})`
          ],
          modelUsed: 'windows-pc-agent-native',
          durationMs: 150
        }
      });
      return;
    }

    // 2. Test Run on Windows Workspace
    if (task.type === 'test_run') {
      const root = normalizePathInput(task.scope?.workspaceRoot || 'D:\\Danvers');
      await reportTask({
        taskId: task.id,
        logMessage: `Running safe verification (node --test) inside '${root}'...`
      });

      const t0 = Date.now();
      const procRes = await new Promise(resolve => {
        execFile('node', ['--test'], { cwd: root, timeout: 30000 }, (err, stdout, stderr) => {
          const out = redactSecrets(`${stdout || ''}\n${stderr || ''}`.trim());
          resolve({
            passed: !err,
            exitCode: err && typeof err.code === 'number' ? err.code : 0,
            output: out || '(no test output)',
            durationMs: Date.now() - t0
          });
        });
      });

      await reportTask({
        taskId: task.id,
        status: procRes.passed ? 'succeeded' : 'failed',
        logMessage: procRes.passed
          ? `Verification tests passed in ${procRes.durationMs}ms.`
          : `Verification tests failed (exit ${procRes.exitCode}).`,
        result: {
          success: procRes.passed,
          summary: procRes.passed
            ? `Tests passed on ${root} (${procRes.durationMs}ms).`
            : `Tests failed with exit code ${procRes.exitCode}.`,
          testResults: [
            {
              command: 'node --test',
              exitCode: procRes.exitCode,
              passed: procRes.passed,
              output: procRes.output,
              durationMs: procRes.durationMs
            }
          ],
          durationMs: procRes.durationMs
        }
      });
      return;
    }

    // 3. Local PC Filesystem / Workspace Analysis
    const root = normalizePathInput(task.scope?.workspaceRoot || 'C:\\');
    let scannedFiles = [];
    try {
      const listing = listPcDirectory(root, 1);
      scannedFiles = listing.items.map(i => (i.isDirectory ? `${i.name}/` : i.name)).slice(0, 40);
    } catch (e) {
      scannedFiles = [];
    }

    await reportTask({
      taskId: task.id,
      logMessage: `Scanned ${scannedFiles.length} entries inside '${root}' on Windows PC.`
    });

    const prompt = `You are Danvers Jarvis running natively on the user's Windows PC.
Directive: ${task.title}
Details: ${task.description || 'Analyze project/folder'}
Workspace Path: ${root}
Files/Folders (${scannedFiles.length}):
${scannedFiles.map(f => `- ${f}`).join('\n')}

Respond concisely in 3-5 clear engineering bullet points covering structure, key findings, and recommended next actions.`;

    let planLines = [];
    let modelUsed = 'windows-pc-inspector';
    let durationMs = 200;

    try {
      const ai = await runOllamaPrompt(prompt, 'qwen2.5-coder:3b');
      planLines = ai.content.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 8);
      modelUsed = `local-ollama:${ai.model}`;
      durationMs = ai.durationMs;
    } catch {
      planLines = [
        `1. Inspected local Windows directory '${root}' (${scannedFiles.length} top-level entries).`,
        `2. Detected items: ${scannedFiles.slice(0, 10).join(', ') || 'Empty directory'}.`,
        '3. Ready for file preview or Antigravity launch on demand.'
      ];
    }

    await reportTask({
      taskId: task.id,
      status: 'succeeded',
      logs: planLines.map(line => ({ level: 'info', message: `[PLAN] ${line}` })),
      logMessage: `PC analysis completed via ${modelUsed} in ${durationMs}ms.`,
      result: {
        success: true,
        summary: `Executed locally on ${os.hostname()} (${root}) via ${modelUsed}`,
        proposedPlan: planLines,
        findings: [`Scanned ${scannedFiles.length} entries in '${root}'`],
        modelUsed,
        durationMs
      }
    });
  } catch (err) {
    console.error(`[TASK ERROR] ${task.id}:`, err.message);
    await reportTask({
      taskId: task.id,
      status: 'failed',
      logMessage: `Windows PC Agent execution failed: ${err.message}`
    });
  } finally {
    activeTaskIds.delete(task.id);
  }
}

async function handleBridgeCommand(cmd) {
  try {
    switch (cmd.action) {
      case 'list_dir': {
        const rawDepth = cmd.payload?.depth;
        const parsedDepth = rawDepth === undefined || rawDepth === null ? 1 : Number(rawDepth);
        const data = listPcDirectory(cmd.payload?.path || 'C:\\', Number.isFinite(parsedDepth) ? parsedDepth : 1);
        return { id: cmd.id, ok: true, data };
      }
      case 'read_file': {
        const data = readPcFile(cmd.payload?.path || '');
        return { id: cmd.id, ok: true, data };
      }
      case 'open_in_antigravity': {
        const data = openInAntigravity(cmd.payload?.targetPath || '');
        return { id: cmd.id, ok: true, data };
      }
      case 'launch_app': {
        const data = launchPcApplication(
          cmd.payload?.appQuery || '',
          Array.isArray(cmd.payload?.args) ? cmd.payload.args : [],
          cmd.payload?.targetPath || ''
        );
        return { id: cmd.id, ok: true, data };
      }
      default:
        return { id: cmd.id, ok: false, error: `Unsupported bridge action: ${cmd.action}` };
    }
  } catch (err) {
    return { id: cmd.id, ok: false, error: err.message };
  }
}

console.log('================================================================');
console.log('DANVERS JARVIS — WINDOWS PC & ANTIGRAVITY AGENT');
console.log('================================================================');
console.log(`Worker ID:      ${workerId}`);
console.log(`Control Plane:  ${controlUrl}`);
console.log(`Hostname/User:  ${cachedTelemetry.hostname} / ${cachedTelemetry.username}`);
console.log(`Drives Found:   ${cachedTelemetry.drives.map(d => d.name).join(', ')}`);
console.log(`Antigravity:    ${cachedTelemetry.antigravity.installed ? 'INSTALLED' : 'NOT FOUND'} (${cachedTelemetry.antigravity.skillsCount} skills)`);
console.log(`Desktop Apps:   ${cachedTelemetry.installedApps.length} indexed`);
console.log('================================================================\n');

let lastTelemetryPush = 0;
let pollBusy = false;

async function pushTelemetry() {
  cachedTelemetry = collectPcTelemetry();
  try {
    const res = await workerFetch('/api/jarvis/workers/pc-bridge', {
      method: 'POST',
      body: JSON.stringify({ telemetry: cachedTelemetry })
    });
    if (res.status === 401) {
      console.error('[FATAL] 401 Unauthorized: Worker token rejected by Control Plane. Exiting.');
      process.exit(1);
    }
    if (res.ok) {
      lastTelemetryPush = Date.now();
      console.log(`[TELEMETRY SYNC] OK (${new Date().toLocaleTimeString()}) — ${cachedTelemetry.installedApps.length} apps, ${cachedTelemetry.drives.length} drives synced.`);
    }
  } catch (err) {
    console.warn('[TELEMETRY SYNC WARNING]:', err.message);
  }
}

async function pollLoop() {
  if (pollBusy) return;
  pollBusy = true;
  try {
    if (Date.now() - lastTelemetryPush >= TELEMETRY_REFRESH_MS) {
      await pushTelemetry();
    }

    const res = await workerFetch('/api/jarvis/workers/pc-bridge', { method: 'GET' });
    if (res.status === 401) {
      console.error('[FATAL] 401 Unauthorized on poll. Exiting.');
      process.exit(1);
    }
    if (!res.ok) return;

    const data = await res.json();
    const pendingCommands = Array.isArray(data.pendingCommands) ? data.pendingCommands : [];
    const queuedTasks = Array.isArray(data.queuedTasks) ? data.queuedTasks : [];

    if (pendingCommands.length > 0) {
      const commandResponses = [];
      for (const cmd of pendingCommands) {
        console.log(`[RPC EXEC] ${cmd.action} ->`, JSON.stringify(cmd.payload));
        const result = await handleBridgeCommand(cmd);
        commandResponses.push(result);
      }
      await workerFetch('/api/jarvis/workers/pc-bridge', {
        method: 'POST',
        body: JSON.stringify({ commandResponses })
      });
    }

    for (const task of queuedTasks) {
      if (!activeTaskIds.has(task.id)) {
        executeWindowsTask(task);
      }
    }
  } catch (err) {
    console.warn('[POLL WARNING]:', err.message);
  } finally {
    pollBusy = false;
  }
}

await pushTelemetry();
setInterval(pollLoop, POLL_INTERVAL_MS);
