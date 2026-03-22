# GitHub Account Manager

A desktop application to organize and manage multiple GitHub accounts in a clean, spreadsheet-like interface — built with Electron, HTML, and JavaScript.

---

## Features

- **Spreadsheet-style table** — one row per GitHub account, sortable and searchable
- **Automatic data fetch** — paste a PAT and the app fetches username, email, account type, and Copilot status automatically
- **Account types detected** — Free / Pro / Student (via GitHub Education API)
- **Copilot status** — shows whether Copilot is active and which plan
- **Manual password column** — store the GitHub account password locally (encrypted on disk)
- **Color-coded tags** — free-text label + color picker for organizing accounts (e.g. "work", "client", "personal")
- **Secure storage** — PATs encrypted at rest using Windows DPAPI via Electron `safeStorage`
- **Windows installer** — NSIS-based `.exe` installer with desktop shortcut

---

## Screenshots

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  🐙 GitHub Account Manager          3 accounts    [🔍 Search] [↺] [+ Add]  │
│─────────────────────────────────────────────────────────────────────────────│
│  # │ 👤 │ Username     │ Password   │ Email            │ Type    │ Copilot  │
│──────────────────────────────────────────────────────────────────────────── │
│  1 │ 🖼 │ john-work    │ ••••••••  │ john@company.com │ ★ Pro   │ ● Active │
│  2 │ 🖼 │ jane-student │ Not set   │ jane@uni.edu     │ 🎓 Stud.│ Inactive │
│  3 │ 🖼 │ my-oss-acc   │ ••••••••  │ me@gmail.com     │ Free    │ Inactive │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### Install (end users)
1. Download `GitHub Account Manager Setup 1.0.0.exe`
2. Double-click → Next → Install → Finish
3. Launch from desktop shortcut

### Build from source (developers)
See [BUILD.md](BUILD.md)

---

## Required PAT Scopes

When creating a Personal Access Token on GitHub, enable these scopes:

| Scope       | Purpose                          | Required? |
|-------------|----------------------------------|-----------|
| `read:user` | Fetch profile info & plan        | ✅ Yes    |
| `user:email`| Fetch email address              | ✅ Yes    |
| `read:org`  | Detect Copilot via org context   | Optional  |

Create a token at: https://github.com/settings/tokens/new

---

## Data & Privacy

- All data is stored **locally** on your machine
- PATs are encrypted using Windows DPAPI — never sent anywhere except GitHub's own API
- Passwords are stored locally and encrypted at rest
- No telemetry, no analytics, no cloud sync

---

## Project Structure

```
github-account-manager/
├── main.js           — Electron main process, GitHub API, IPC handlers
├── preload.js        — Secure context bridge
├── renderer/
│   ├── index.html    — App shell & UI structure
│   ├── style.css     — Dark theme stylesheet
│   └── renderer.js   — All UI logic & state management
├── assets/           — App icons (add icon.ico for custom icon)
├── docs/             — Documentation
├── BUILD.md          — Build & installer instructions
├── LICENSE.txt       — MIT License
└── package.json      — Dependencies & electron-builder config
```

---

## Tech Stack

| Layer       | Technology        |
|-------------|-------------------|
| Shell       | Electron 29       |
| UI          | Vanilla HTML/CSS/JS |
| Styling     | Custom dark theme (GitHub-inspired) |
| API         | GitHub REST API v3 |
| Storage     | JSON + Electron safeStorage (DPAPI) |
| Installer   | electron-builder NSIS |

---

## License

MIT © 2024 GitHub Account Manager
