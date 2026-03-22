# Technical Documentation — GitHub Account Manager

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                         Electron App                         │
│                                                              │
│   ┌────────────────┐        ┌────────────────────────────┐  │
│   │  Main Process  │◄──────►│      Renderer Process      │  │
│   │  (Node.js)     │  IPC   │  (Chromium / HTML+JS+CSS)  │  │
│   │                │        │                            │  │
│   │  main.js       │        │  renderer/index.html       │  │
│   │  ─ window mgmt │        │  renderer/style.css        │  │
│   │  ─ GitHub API  │        │  renderer/renderer.js      │  │
│   │  ─ file I/O    │        │                            │  │
│   │  ─ safeStorage │        │  (context-isolated)        │  │
│   └────────┬───────┘        └────────────────────────────┘  │
│            │                         ▲                       │
│   ┌────────▼───────┐        ┌────────┴───────┐              │
│   │   preload.js   │◄──────►│ window.electron│              │
│   │  contextBridge │        │      API       │              │
│   └────────────────┘        └────────────────┘              │
└─────────────────────────────────────────────────────────────┘
```

The app follows the standard Electron security model:
- **Context isolation** enabled — renderer cannot access Node.js APIs directly
- **Node integration** disabled — no direct `require()` in renderer
- **contextBridge** (preload.js) safely exposes a minimal, typed API surface

---

## File Reference

### `main.js` — Main Process
Responsibilities:
- Create and manage the `BrowserWindow`
- Handle all IPC (inter-process communication) calls from the renderer
- Make HTTP requests to the GitHub API (Node.js `fetch`)
- Read/write `accounts.json` to disk
- Encrypt/decrypt PATs using `safeStorage`

### `preload.js` — Context Bridge
Exposes four methods to the renderer via `window.electronAPI`:
```javascript
window.electronAPI = {
  loadAccounts()           // → Promise<Account[]>
  saveAccounts(accounts)   // → Promise<{ success: boolean }>
  fetchGitHubUser({ pat }) // → Promise<FetchResult>
  openExternal(url)        // → void
  getAppVersion()          // → Promise<string>
}
```

### `renderer/renderer.js` — UI Logic
All state management and DOM manipulation lives here.
Key state:
- `accounts: Account[]` — master in-memory list
- `visibleIds: string[]` — filtered IDs (post-search)
- `revealedPasswords: Record<string, boolean>` — UI-only eye toggle state
- `editingPasswordId: string | null` — which row is in password-edit mode
- `tagEditId: string | null` — which row's tag popover is open

---

## Data Model

### Account Object
```typescript
interface Account {
  id: string;              // e.g. "m5x1abk2f"  (Date.now().toString(36) + random)
  pat: string;             // GitHub Personal Access Token (in memory only)
  username: string;        // GitHub login handle
  name: string;            // GitHub display name
  email: string;           // Primary email address
  avatarUrl: string;       // GitHub avatar image URL
  accountType: 'pro' | 'normal' | 'student';
  copilotStatus: {
    enabled: boolean;
    plan: string | null;   // e.g. "individual", "business"
  };
  password: string;        // Stored locally, user-entered
  tagText: string;         // Custom label text
  tagColor: string;        // Hex color, e.g. "#388bfd"
  addedAt: string;         // ISO 8601 timestamp
  lastRefreshed: string;   // ISO 8601 timestamp
}
```

### Persisted Format (`accounts.json`)
The `pat` field is never written to disk in plain text.
```typescript
interface StoredAccount extends Omit<Account, 'pat'> {
  encryptedPat: string | null;  // base64-encoded DPAPI ciphertext
}
```

---

## GitHub API Calls

The app makes the following requests when adding or refreshing an account:

| Endpoint | Method | Purpose | Required Scope |
|----------|--------|---------|---------------|
| `api.github.com/user` | GET | Username, display name, avatar, plan | `read:user` |
| `api.github.com/user/emails` | GET | Primary email (if profile email is null) | `user:email` |
| `education.github.com/api/user` | GET | Student developer pack status | `read:user` |
| `api.github.com/user/copilot` | GET | Copilot subscription info | `read:user` / `read:org` |

All requests include:
```
Authorization: token <PAT>
Accept: application/vnd.github+json
User-Agent: GitHub-Account-Manager/1.0.0
X-GitHub-Api-Version: 2022-11-28
```

### Account Type Detection Logic
```
/user → user.plan.name
  "pro" / "team" / "enterprise"  → accountType = "pro"
  "free"                          → accountType = "normal"
  
education.github.com/api/user
  { student: true }               → accountType = "student" (overrides above)
```

### Error Handling
- HTTP 401 → "Invalid PAT" (expired or wrong)
- HTTP 403 → "Missing scopes"
- HTTP 0 (network) → connection error message
- Education/Copilot endpoints → silently skipped on failure (non-critical)

---

## Security

### PAT Storage
PATs are stored encrypted using Electron's `safeStorage` API, which wraps:
- **Windows:** Windows Data Protection API (DPAPI) — user-account-scoped encryption
- **macOS:** Keychain
- **Linux:** libsecret / KWallet

The encrypted bytes are base64-encoded and stored in `accounts.json` as `encryptedPat`.

If `safeStorage.isEncryptionAvailable()` returns false (rare edge case), the PAT is
not stored and the user will need to re-enter it on next launch.

### Content Security Policy
The renderer enforces a strict CSP:
```
default-src 'self';
img-src 'self' https://avatars.githubusercontent.com data:;
style-src 'self' 'unsafe-inline';
script-src 'self';
```
This prevents XSS, remote script injection, and unauthorized resource loading.

### No Remote Code
The app makes no HTTP requests from the renderer process. All GitHub API calls
go through the main process IPC channel, which validates inputs before fetching.

---

## IPC Channel Reference

| Channel | Direction | Payload | Return |
|---------|-----------|---------|--------|
| `load-accounts` | R→M | — | `Account[]` |
| `save-accounts` | R→M | `Account[]` | `{ success: boolean }` |
| `fetch-github-user` | R→M | `{ pat: string }` | `FetchResult` |
| `open-external` | R→M | `url: string` | `void` |
| `get-app-version` | R→M | — | `string` |

All channels use `ipcMain.handle` / `ipcRenderer.invoke` (promise-based, no callbacks).

---

## Installer Configuration (electron-builder)

The NSIS installer is configured in `package.json` under `"build"`:

```json
{
  "nsis": {
    "oneClick": false,                       // Shows installer UI (not silent)
    "perMachine": false,                     // Installs per-user (no admin needed)
    "allowToChangeInstallationDirectory": true,
    "createDesktopShortcut": true,
    "createStartMenuShortcut": true,
    "deleteAppDataOnUninstall": false        // Preserves accounts.json on uninstall
  }
}
```

`deleteAppDataOnUninstall: false` means accounts survive uninstall/reinstall cycles.

---

## Extending the App

### Adding a new column
1. Add the field to the `Account` interface above
2. Fetch/compute it in the `fetch-github-user` IPC handler (`main.js`)
3. Add a `<th>` to `renderer/index.html`
4. Add a `<td>` builder function in `renderer.js` → `buildRow()`
5. Add CSS for the column width

### Adding a new GitHub API endpoint
In `main.js`, use the existing `githubFetch()` helper:
```javascript
const { ok, status, data } = await githubFetch('/your/endpoint', pat);
if (ok) { /* use data */ }
```

### Changing the data file location
In `main.js`:
```javascript
dataPath = path.join(app.getPath('userData'), 'accounts.json');
// Change 'userData' to 'documents', 'desktop', etc.
// See: https://www.electronjs.org/docs/latest/api/app#appgetpathname
```

---

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `electron` | ^29.0.0 | Desktop app shell |
| `electron-builder` | ^24.9.1 | Build & packaging |

No runtime npm dependencies — the app uses only:
- Electron built-ins (`BrowserWindow`, `ipcMain`, `safeStorage`, `shell`)
- Node.js built-ins (`fs`, `path`)
- Native browser `fetch` (Node 18+, bundled with Electron 29)
