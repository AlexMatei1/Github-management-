# 🔨 Build Guide — GitHub Account Manager

## Prerequisites

| Tool       | Version   | Download                           |
|------------|-----------|------------------------------------|
| Node.js    | 18 or 20  | https://nodejs.org                 |
| npm        | (bundled) | Included with Node.js              |
| Windows    | 10/11 x64 | Required to build the .exe natively |

---

## Quick Build (3 steps)

### 1. Install dependencies
Open a terminal in the project root folder:
```bash
npm install
```
This downloads Electron (~100 MB) and electron-builder automatically.

### 2. Build the Windows installer
```bash
npm run build
```
electron-builder will compile the app and produce:
```
dist/
  GitHub Account Manager Setup 1.0.0.exe   ← This is your installer
```

### 3. Distribute
Send the single `.exe` file to anyone. They double-click it, click through
a few screens (license → install path → desktop shortcut), and it's done.

---

## Optional: Add a Custom App Icon

1. Create a 256×256 PNG of your icon
2. Convert to `.ico` using https://convertio.co/png-ico/ or https://icoconvert.com
3. Save as `assets/icon.ico`
4. In `package.json`, under `"win"`, add:
   ```json
   "icon": "assets/icon.ico"
   ```
5. Under `"nsis"`, change:
   ```json
   "installerHeaderIcon": "assets/icon.ico"
   ```
6. Re-run `npm run build`

---

## Optional: Portable Version (no installer)

```bash
npm run build:portable
```
Produces a standalone `GitHub Account Manager 1.0.0.exe` that runs
without installation (single file, can run from USB drive).

---

## Run Without Building (Development)

```bash
npm start
```

With debug logging:
```bash
npm run dev
```

---

## Output File Sizes

| File                                        | Size      |
|---------------------------------------------|-----------|
| `GitHub Account Manager Setup 1.0.0.exe`    | ~95 MB    |
| `GitHub Account Manager 1.0.0.exe` (portable) | ~110 MB |

Electron bundles the Chromium engine and Node.js runtime, which accounts
for most of the file size.

---

## Troubleshooting

| Problem                            | Solution                                        |
|------------------------------------|-------------------------------------------------|
| `npm install` fails                | Ensure Node 18+ is installed: `node --version`  |
| Build fails with icon error        | Remove `installerHeaderIcon` line from package.json |
| App won't start after install      | Check Windows Defender didn't quarantine the exe |
| `safeStorage` encryption warning   | Normal on some machines — PAT stored unencrypted |
| GitHub API 401 errors              | PAT is expired or missing scopes                |

---

## Where User Data Is Stored

After installation, account data lives at:
```
C:\Users\<Username>\AppData\Roaming\github-account-manager\accounts.json
```
PATs are encrypted using Windows DPAPI (via Electron's `safeStorage`).
Uninstalling the app does **not** delete this file by design — reinstalling
restores all your accounts automatically.

To manually clear data, delete the `accounts.json` file above.
