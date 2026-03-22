const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let dataPath;

// ─────────────────────────────────────────────
// GitHub API helper
// ─────────────────────────────────────────────
async function githubFetch(endpoint, pat) {
  const url = endpoint.startsWith('http') ? endpoint : `https://api.github.com${endpoint}`;
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `token ${pat}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'GitHub-Account-Manager/1.0.0',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
    const data = res.ok ? await res.json() : null;
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: err.message };
  }
}

// ─────────────────────────────────────────────
// Window
// ─────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 740,
    minWidth: 960,
    minHeight: 560,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
    backgroundColor: '#0d1117',
    title: 'GitHub Account Manager',
    show: false,
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });
}

app.whenReady().then(() => {
  dataPath = path.join(app.getPath('userData'), 'accounts.json');
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─────────────────────────────────────────────
// IPC: Persistence
// ─────────────────────────────────────────────
ipcMain.handle('load-accounts', () => {
  try {
    if (!fs.existsSync(dataPath)) return [];
    const raw = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
    return raw.map((account) => {
      let pat = '';
      try {
        if (account.encryptedPat && safeStorage.isEncryptionAvailable()) {
          pat = safeStorage.decryptString(Buffer.from(account.encryptedPat, 'base64'));
        }
      } catch { /* decryption failed, PAT lost */ }
      const { encryptedPat, ...rest } = account;
      return { ...rest, pat };
    });
  } catch {
    return [];
  }
});

ipcMain.handle('save-accounts', (_, accounts) => {
  try {
    const toSave = accounts.map(({ pat, ...account }) => {
      let encryptedPat = null;
      try {
        if (pat && safeStorage.isEncryptionAvailable()) {
          encryptedPat = safeStorage.encryptString(pat).toString('base64');
        }
      } catch { /* store without encryption */ }
      return { ...account, encryptedPat };
    });
    fs.writeFileSync(dataPath, JSON.stringify(toSave, null, 2), 'utf-8');
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// ─────────────────────────────────────────────
// IPC: GitHub API
// ─────────────────────────────────────────────
ipcMain.handle('fetch-github-user', async (_, { pat }) => {
  if (!pat || !pat.trim()) {
    return { success: false, error: 'PAT cannot be empty.' };
  }

  // 1. Basic user info
  const { ok, status, data: user } = await githubFetch('/user', pat);
  if (!ok) {
    if (status === 401) return { success: false, error: 'Invalid PAT — unauthorized. Check your token and required scopes.' };
    if (status === 403) return { success: false, error: 'Forbidden. The PAT may be missing required scopes.' };
    return { success: false, error: `GitHub API error (HTTP ${status}). Check your connection.` };
  }

  // 2. Email — try public profile first, then private emails endpoint
  let email = user.email || null;
  if (!email) {
    const { ok: eOk, data: emails } = await githubFetch('/user/emails', pat);
    if (eOk && Array.isArray(emails) && emails.length > 0) {
      const primary = emails.find((e) => e.primary) || emails[0];
      email = primary?.email || null;
    }
  }
  email = email || 'Not public';

  // 3. Account type based on plan
  let accountType = 'normal';
  const planName = user.plan?.name?.toLowerCase() || '';
  if (['pro', 'team', 'enterprise'].includes(planName)) {
    accountType = 'pro';
  }

  // 4. Student check via GitHub Education API
  try {
    const { ok: eduOk, data: edu } = await githubFetch('https://education.github.com/api/user', pat);
    if (eduOk && edu?.student === true) {
      accountType = 'student';
    }
  } catch { /* education API unavailable */ }

  // 5. Copilot subscription check
  let copilotStatus = { enabled: false, plan: null };
  try {
    const { ok: copOk, data: cop } = await githubFetch('/user/copilot', pat);
    if (copOk && cop) {
      copilotStatus = {
        enabled: true,
        plan: cop.plan?.type || cop.copilot_plan || 'individual',
      };
    }
  } catch { /* copilot API unavailable or not subscribed */ }

  return {
    success: true,
    data: {
      username: user.login,
      name: user.name || user.login,
      email,
      avatarUrl: user.avatar_url || '',
      accountType,
      copilotStatus,
      publicRepos: user.public_repos ?? 0,
      followers: user.followers ?? 0,
    },
  };
});

// ─────────────────────────────────────────────
// IPC: Shell
// ─────────────────────────────────────────────
ipcMain.handle('open-external', (_, url) => shell.openExternal(url));
ipcMain.handle('get-app-version', () => app.getVersion());

// ─────────────────────────────────────────────
// IPC: Auto-start (Windows login item)
// ─────────────────────────────────────────────
ipcMain.handle('get-auto-start', () => {
  // During development (npm start) execPath is electron.exe — skip
  if (!app.isPackaged) return { enabled: false, devMode: true };
  const settings = app.getLoginItemSettings();
  return { enabled: settings.openAtLogin, devMode: false };
});

ipcMain.handle('set-auto-start', (_, enable) => {
  if (!app.isPackaged) return { success: false, reason: 'dev-mode' };
  try {
    app.setLoginItemSettings({
      openAtLogin: enable,
      openAsHidden: false,
      path: process.execPath,
      args: [],
    });
    const confirmed = app.getLoginItemSettings().openAtLogin;
    return { success: true, enabled: confirmed };
  } catch (err) {
    return { success: false, reason: err.message };
  }
});
