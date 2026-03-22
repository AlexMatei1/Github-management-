# User Guide — GitHub Account Manager

## Table of Contents
1. [Installation](#installation)
2. [Adding Your First Account](#adding-your-first-account)
3. [Understanding the Table](#understanding-the-table)
4. [Managing Passwords](#managing-passwords)
5. [Using Tags](#using-tags)
6. [Refreshing Account Data](#refreshing-account-data)
7. [Searching & Filtering](#searching--filtering)
8. [Keyboard Shortcuts](#keyboard-shortcuts)
9. [Troubleshooting](#troubleshooting)

---

## Installation

1. Download **`GitHub Account Manager Setup 1.0.0.exe`**
2. Double-click the installer
3. Click **Next** → accept the license → choose installation folder (default is fine)
4. Tick **"Create desktop shortcut"** (already checked by default)
5. Click **Install** → **Finish**
6. The app launches automatically

> **Note:** Windows SmartScreen may show a warning on first launch since the app isn't code-signed. Click **"More info"** → **"Run anyway"** to proceed.

---

## Adding Your First Account

### Step 1 — Create a Personal Access Token on GitHub

1. Open [github.com/settings/tokens/new](https://github.com/settings/tokens/new)  
   *(The app's "Add Account" dialog has a direct link that opens this for you)*
2. Give it a name like `GitHub Account Manager`
3. Set an expiration (90 days recommended)
4. Select these scopes:
   - ✅ `read:user` — read your profile and plan type
   - ✅ `user:email` — read your email address
   - ☑️ `read:org` *(optional)* — needed to detect Copilot in org accounts
5. Click **Generate token** and copy it

### Step 2 — Add it to the app

1. Click **"+ Add Account"** in the top-right corner (or press `Ctrl+N`)
2. Paste your token into the **Personal Access Token** field
3. Click **Fetch & Connect**
4. The app contacts GitHub's API and fills in all the info automatically
5. The account appears in the table instantly

You can add as many accounts as you like — there is no limit.

---

## Understanding the Table

Each row represents one GitHub account. The columns are:

| Column | Source | Description |
|--------|--------|-------------|
| **#** | — | Row number |
| **Avatar** | GitHub API | Profile picture |
| **Username** | GitHub API | Login handle + display name |
| **Password** | You (manual) | GitHub account password stored locally |
| **Email** | GitHub API | Primary email (public or private) |
| **Account Type** | GitHub API | Free / Pro / Student |
| **Copilot** | GitHub API | Active/Inactive + plan type |
| **Tag** | You (manual) | Custom label with your chosen color |
| **Actions** | — | Refresh ↺ or Delete 🗑 |

### Account Type badges explained

| Badge | Meaning |
|-------|---------|
| **★ Pro** | GitHub Pro, Team, or Enterprise plan |
| **🎓 Student** | Verified GitHub Student Developer Pack |
| **Free** | Standard free GitHub account |

### Copilot badges explained

| Badge | Meaning |
|-------|---------|
| **● Active** | Copilot subscription is active (plan shown) |
| **Inactive** | No Copilot subscription detected |

> **Note:** Copilot detection requires the `read:org` scope on your PAT for organization-managed seats.

---

## Managing Passwords

The **Password** column lets you store your GitHub account password locally for reference.

> ⚠️ Passwords are stored locally on your machine and encrypted using Windows DPAPI. They are never sent anywhere.

### Set or edit a password
1. Click the **pencil icon** (✏) in the password column of any row
2. Type your password in the inline input field
3. Press **Enter** to save or **Escape** to cancel

### Show/hide a password
- Click the **eye icon** (👁) to reveal the password in plain text
- Click it again to hide it

---

## Using Tags

Tags let you organize accounts with a custom label and color — like GitHub's label system.

### Add a tag
1. Click **"+ Add tag"** in the Tag column of a row
2. A small popover appears:
   - **Text field** — type your label (e.g. `work`, `personal`, `client-A`)
   - **Color picker** — click to choose any color
   - **Preset dots** — click a dot to quickly pick from 8 preset colors
   - **Preview** — shows how the tag will look in real time
3. Click **Save Tag**

### Edit a tag
Click the existing colored tag pill — the same popover opens with the current values.

### Remove a tag
Open the popover, clear the text field, and click **Save Tag**.

---

## Refreshing Account Data

GitHub data (email, account type, Copilot status) can change over time. Refresh to sync.

### Refresh a single account
Click the **↺ refresh icon** in the Actions column of that row.

### Refresh all accounts
Click the **Refresh All** button in the top bar.

The app re-fetches data from GitHub using the stored PAT. Any changes (e.g. upgraded to Pro, Copilot activated) will update instantly.

---

## Searching & Filtering

Use the **search bar** (top right) to filter accounts in real time.

Search matches against:
- Username
- Email address
- Tag text
- Account type (e.g. type "pro" or "student")

Press `Ctrl+F` to jump focus to the search bar from anywhere in the app.

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+N` | Open "Add Account" dialog |
| `Ctrl+F` | Focus the search bar |
| `Enter` | Confirm dialog / save password edit |
| `Escape` | Close any open dialog or popover |

---

## Troubleshooting

### "Invalid PAT — unauthorized"
Your token has expired or was entered incorrectly. Go to GitHub → Settings → Tokens and generate a new one.

### "Missing required scopes"
The token doesn't have `read:user` or `user:email`. Regenerate it with the correct scopes.

### Email shows "Not public"
Your GitHub profile email is hidden. The app tried to fetch it via the private email API (`user:email` scope), but the token may be missing that scope.

### Account type shows "Free" but I have Pro
Make sure the `read:user` scope is on your PAT. GitHub only exposes plan information with that scope.

### Copilot shows "Inactive" but I have Copilot
- For **individual** Copilot: ensure your PAT has `read:user`
- For **org-managed** Copilot seats: also add `read:org`

### Windows SmartScreen blocks the installer
This is normal for unsigned apps. Click **"More info"** then **"Run anyway"**.

### Where is my data stored?
```
C:\Users\<Your Name>\AppData\Roaming\github-account-manager\accounts.json
```
