/* jshint esversion: 11 */
'use strict';

// ─────────────────────────────────────────────────────────
// State
// ─────────────────────────────────────────────────────────
let accounts = [];          // master list
let visibleIds = [];        // after search filter
let revealedPasswords = {}; // { id: true } for shown passwords
let editingPasswordId = null;
let tagEditId = null;

const TAG_PRESETS = [
  '#388bfd', '#238636', '#bc8cff', '#e3b341',
  '#ff7b72', '#f78166', '#79c0ff', '#56d364',
];

// ─────────────────────────────────────────────────────────
// DOM refs
// ─────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const accountsBody   = $('accountsBody');
const emptyState     = $('emptyState');
const accountCount   = $('accountCount');
const statusText     = $('statusText');
const searchInput    = $('searchInput');
const modalOverlay   = $('modalOverlay');
const patInput       = $('patInput');
const modalError     = $('modalError');
const modalSpinner   = $('modalSpinner');
const modalBtnText   = $('modalBtnText');
const modalSubmit    = $('modalSubmit');
const tagPopover     = $('tagPopover');
const tagTextInput   = $('tagTextInput');
const tagColorInput  = $('tagColorInput');
const tagPreview     = $('tagPreview');
const tagPresets     = $('tagPresets');
const toast          = $('toast');
const toastMsg       = $('toastMsg');
// Settings
const settingsOverlay  = $('settingsOverlay');
const autoStartToggle  = $('autoStartToggle');
const autoStartNotice  = $('autoStartNotice');
const devModeNotice    = $('devModeNotice');

// ─────────────────────────────────────────────────────────
// Init
// ─────────────────────────────────────────────────────────
async function init() {
  // App version
  try {
    const ver = await window.electronAPI.getAppVersion();
    $('appVersion').textContent = `v${ver}`;
    $('settingsVersion').textContent = `v${ver}`;
  } catch {}

  // Load stored accounts
  setStatus('Loading accounts…');
  try {
    accounts = (await window.electronAPI.loadAccounts()) || [];
  } catch {
    accounts = [];
  }

  buildTagPresets();
  renderTable();
  setStatus('Ready');
}

// ─────────────────────────────────────────────────────────
// Rendering
// ─────────────────────────────────────────────────────────
function renderTable() {
  const q = searchInput.value.toLowerCase().trim();
  visibleIds = accounts
    .filter((a) =>
      !q ||
      a.username?.toLowerCase().includes(q) ||
      a.email?.toLowerCase().includes(q) ||
      a.tagText?.toLowerCase().includes(q) ||
      a.accountType?.toLowerCase().includes(q)
    )
    .map((a) => a.id);

  accountsBody.innerHTML = '';
  visibleIds.forEach((id, idx) => {
    const account = accounts.find((a) => a.id === id);
    accountsBody.appendChild(buildRow(account, idx + 1));
  });

  // Empty state
  if (accounts.length === 0) {
    emptyState.classList.add('visible');
  } else {
    emptyState.classList.remove('visible');
  }

  // Count badge
  const total = accounts.length;
  accountCount.textContent = `${total} account${total !== 1 ? 's' : ''}`;
}

function buildRow(a, num) {
  const tr = document.createElement('tr');
  tr.dataset.id = a.id;

  // # column
  const tdNum = document.createElement('td');
  tdNum.className = 'col-num row-num';
  tdNum.textContent = num;
  tr.appendChild(tdNum);

  // Avatar
  const tdAvatar = document.createElement('td');
  tdAvatar.className = 'col-avatar';
  if (a.avatarUrl) {
    const img = document.createElement('img');
    img.src = a.avatarUrl;
    img.alt = a.username;
    img.className = 'avatar';
    img.onerror = () => img.replaceWith(avatarPlaceholder(a.username));
    tdAvatar.appendChild(img);
  } else {
    tdAvatar.appendChild(avatarPlaceholder(a.username));
  }
  tr.appendChild(tdAvatar);

  // Username
  const tdUser = document.createElement('td');
  tdUser.className = 'col-username';
  tdUser.innerHTML = `
    <div class="username-cell">
      <span class="username-main ellipsis">${esc(a.username || '—')}</span>
      ${a.name && a.name !== a.username ? `<span class="username-name ellipsis">${esc(a.name)}</span>` : ''}
    </div>`;
  tr.appendChild(tdUser);

  // Password
  const tdPwd = document.createElement('td');
  tdPwd.className = 'col-password';
  tdPwd.appendChild(buildPasswordCell(a));
  tr.appendChild(tdPwd);

  // Email
  const tdEmail = document.createElement('td');
  tdEmail.className = 'col-email ellipsis';
  tdEmail.title = a.email || '—';
  tdEmail.textContent = a.email || '—';
  tr.appendChild(tdEmail);

  // Account type
  const tdType = document.createElement('td');
  tdType.className = 'col-type';
  tdType.appendChild(buildTypeBadge(a.accountType));
  tr.appendChild(tdType);

  // Copilot
  const tdCopilot = document.createElement('td');
  tdCopilot.className = 'col-copilot';
  tdCopilot.appendChild(buildCopilotBadge(a.copilotStatus));
  tr.appendChild(tdCopilot);

  // Tag
  const tdTag = document.createElement('td');
  tdTag.className = 'col-tag';
  tdTag.appendChild(buildTagCell(a));
  tr.appendChild(tdTag);

  // Actions
  const tdActions = document.createElement('td');
  tdActions.className = 'col-actions action-cell';
  tdActions.appendChild(buildActionCell(a));
  tr.appendChild(tdActions);

  return tr;
}

function avatarPlaceholder(username) {
  const el = document.createElement('div');
  el.className = 'avatar-placeholder';
  el.textContent = (username || '?')[0].toUpperCase();
  return el;
}

function buildPasswordCell(a) {
  const cell = document.createElement('div');
  cell.className = 'password-cell';

  const textSpan = document.createElement('span');
  if (!a.password) {
    textSpan.className = 'password-empty';
    textSpan.textContent = 'Not set';
  } else if (revealedPasswords[a.id]) {
    textSpan.className = 'password-reveal monospace ellipsis';
    textSpan.textContent = a.password;
    textSpan.title = a.password;
  } else {
    textSpan.className = 'password-dots';
    textSpan.textContent = '••••••••';
  }

  const actions = document.createElement('div');
  actions.className = 'password-actions';

  // Eye toggle (only if password exists)
  if (a.password) {
    const eyeBtn = document.createElement('button');
    eyeBtn.className = 'icon-btn';
    eyeBtn.title = revealedPasswords[a.id] ? 'Hide password' : 'Show password';
    eyeBtn.innerHTML = revealedPasswords[a.id]
      ? `<svg viewBox="0 0 16 16" fill="currentColor" width="13" height="13"><path d="M13.359 11.238C15.06 9.72 16 8 16 8s-3-5.5-8-5.5a7.028 7.028 0 0 0-2.79.588l.77.771A5.944 5.944 0 0 1 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.134 13.134 0 0 1 14.828 8c-.058.087-.122.183-.195.288-.335.48-.83 1.12-1.465 1.755-.165.165-.337.328-.517.486l.708.709z"/><path d="M11.297 9.176a3.5 3.5 0 0 0-4.474-4.474l.823.823a2.5 2.5 0 0 1 2.829 2.829l.822.822zm-2.943 1.299.822.822a3.5 3.5 0 0 1-4.474-4.474l.823.823a2.5 2.5 0 0 0 2.829 2.829z"/><path d="M3.35 5.47c-.18.16-.353.322-.518.487A13.134 13.134 0 0 0 1.172 8l.195.288c.335.48.83 1.12 1.465 1.755C4.121 11.332 5.881 12.5 8 12.5c.716 0 1.39-.133 2.02-.36l.77.772A7.029 7.029 0 0 1 8 13.5C3 13.5 0 8 0 8s.939-1.721 2.641-3.238l.708.709zm10.296 8.884-12-12 .708-.708 12 12-.708.708z"/></svg>`
      : `<svg viewBox="0 0 16 16" fill="currentColor" width="13" height="13"><path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a13.133 13.133 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5c2.12 0 3.879 1.168 5.168 2.457A13.133 13.133 0 0 1 14.828 8c-.058.087-.122.183-.195.288-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5c-2.12 0-3.879-1.168-5.168-2.457A13.134 13.134 0 0 1 1.172 8z"/><path d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0z"/></svg>`;
    eyeBtn.addEventListener('click', () => {
      revealedPasswords[a.id] = !revealedPasswords[a.id];
      renderTable();
    });
    actions.appendChild(eyeBtn);
  }

  // Edit password
  const editBtn = document.createElement('button');
  editBtn.className = 'icon-btn';
  editBtn.title = 'Edit password';
  editBtn.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" width="13" height="13"><path d="M12.854.146a.5.5 0 0 0-.707 0L10.5 1.793 14.207 5.5l1.647-1.646a.5.5 0 0 0 0-.708l-3-3zm.646 6.061L9.793 2.5 3.293 9H3.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.207l6.5-6.5zm-7.468 7.468A.5.5 0 0 1 6 13.5V13h-.5a.5.5 0 0 1-.5-.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.5-.5V10h-.5a.499.499 0 0 1-.175-.032l-.179.178a.5.5 0 0 0-.11.168l-2 5a.5.5 0 0 0 .65.65l5-2a.5.5 0 0 0 .168-.11l.178-.178z"/></svg>`;
  editBtn.addEventListener('click', () => startPasswordEdit(a.id));
  actions.appendChild(editBtn);

  cell.appendChild(textSpan);
  cell.appendChild(actions);
  return cell;
}

function buildTypeBadge(type) {
  const span = document.createElement('span');
  span.className = 'badge';
  switch (type) {
    case 'pro':
      span.classList.add('badge-pro');
      span.innerHTML = '★ Pro';
      break;
    case 'student':
      span.classList.add('badge-student');
      span.innerHTML = '🎓 Student';
      break;
    default:
      span.classList.add('badge-normal');
      span.textContent = 'Free';
  }
  return span;
}

function buildCopilotBadge(copilot) {
  const span = document.createElement('span');
  span.className = 'badge';
  if (copilot?.enabled) {
    span.classList.add('badge-copilot-on');
    const planLabel = copilot.plan ? ` · ${copilot.plan}` : '';
    span.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" width="10" height="10"><path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0zM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0z"/></svg> Active${esc(planLabel)}`;
  } else {
    span.classList.add('badge-copilot-off');
    span.textContent = 'Inactive';
  }
  return span;
}

function buildTagCell(a) {
  const cell = document.createElement('div');
  cell.className = 'tag-cell';
  const pill = document.createElement('span');
  pill.className = 'tag-pill';

  if (a.tagText) {
    pill.style.backgroundColor = (a.tagColor || '#388bfd') + '22';
    pill.style.color = a.tagColor || '#388bfd';
    pill.style.borderColor = (a.tagColor || '#388bfd') + '88';
    pill.textContent = a.tagText;
  } else {
    pill.classList.add('empty-tag');
    pill.textContent = '+ Add tag';
  }

  pill.addEventListener('click', (e) => openTagPopover(a.id, e));
  cell.appendChild(pill);
  return cell;
}

function buildActionCell(a) {
  const cell = document.createElement('div');
  cell.className = 'action-cell';

  // Refresh
  const refreshBtn = document.createElement('button');
  refreshBtn.className = 'icon-btn';
  refreshBtn.title = 'Refresh from GitHub';
  refreshBtn.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" width="13" height="13"><path d="M11.534 7h3.932a.25.25 0 0 1 .192.41l-1.966 2.36a.25.25 0 0 1-.384 0l-1.966-2.36a.25.25 0 0 1 .192-.41zm-11 2h3.932a.25.25 0 0 0 .192-.41L2.692 6.23a.25.25 0 0 0-.384 0L.342 8.59A.25.25 0 0 0 .534 9z"/><path fill-rule="evenodd" d="M8 3c-1.552 0-2.94.707-3.857 1.818a.5.5 0 1 1-.771-.636A6.002 6.002 0 0 1 13.917 7H12.9A5.002 5.002 0 0 0 8 3zM3.1 9a5.002 5.002 0 0 0 8.757 2.182.5.5 0 1 1 .771.636A6.002 6.002 0 0 1 2.083 9H3.1z"/></svg>`;
  refreshBtn.addEventListener('click', () => refreshAccount(a.id));
  cell.appendChild(refreshBtn);

  // Delete
  const delBtn = document.createElement('button');
  delBtn.className = 'icon-btn danger';
  delBtn.title = 'Remove account';
  delBtn.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" width="13" height="13"><path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5zm3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V6z"/><path fill-rule="evenodd" d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1v1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4H4.118zM2.5 3V2h11v1h-11z"/></svg>`;
  delBtn.addEventListener('click', () => deleteAccount(a.id));
  cell.appendChild(delBtn);

  return cell;
}

// ─────────────────────────────────────────────────────────
// Password inline edit
// ─────────────────────────────────────────────────────────
function startPasswordEdit(id) {
  editingPasswordId = id;
  const a = accounts.find((x) => x.id === id);
  if (!a) return;

  const tr = accountsBody.querySelector(`tr[data-id="${id}"]`);
  if (!tr) return;
  const td = tr.querySelector('.col-password');

  td.innerHTML = '';
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'password-edit-input';
  inp.value = a.password || '';
  inp.placeholder = 'Enter password…';
  td.appendChild(inp);
  inp.focus();
  inp.select();

  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmPasswordEdit(id, inp.value);
    if (e.key === 'Escape') { editingPasswordId = null; renderTable(); }
  });
  inp.addEventListener('blur', () => {
    if (editingPasswordId === id) confirmPasswordEdit(id, inp.value);
  });
}

async function confirmPasswordEdit(id, value) {
  editingPasswordId = null;
  const a = accounts.find((x) => x.id === id);
  if (!a) return;
  a.password = value.trim();
  await save();
  renderTable();
  showToast('Password updated', 'success');
}

// ─────────────────────────────────────────────────────────
// Tag popover
// ─────────────────────────────────────────────────────────
function buildTagPresets() {
  tagPresets.innerHTML = '';
  TAG_PRESETS.forEach((color) => {
    const dot = document.createElement('button');
    dot.className = 'preset-dot';
    dot.style.backgroundColor = color;
    dot.title = color;
    dot.addEventListener('click', () => {
      tagColorInput.value = color;
      updateTagPreview();
      tagPresets.querySelectorAll('.preset-dot').forEach((d) => d.classList.remove('active'));
      dot.classList.add('active');
    });
    tagPresets.appendChild(dot);
  });
}

function openTagPopover(id, event) {
  tagEditId = id;
  const a = accounts.find((x) => x.id === id);
  if (!a) return;

  tagTextInput.value = a.tagText || '';
  tagColorInput.value = a.tagColor || '#388bfd';

  // Mark active preset
  tagPresets.querySelectorAll('.preset-dot').forEach((d) => {
    d.classList.toggle('active', d.style.backgroundColor === hexToRgb(tagColorInput.value));
  });

  updateTagPreview();

  // Position near click
  const rect = event.target.getBoundingClientRect();
  const popoverW = 240, popoverH = 200;
  let left = rect.left;
  let top = rect.bottom + 6;
  if (left + popoverW > window.innerWidth - 10) left = window.innerWidth - popoverW - 10;
  if (top + popoverH > window.innerHeight - 10) top = rect.top - popoverH - 6;

  tagPopover.style.left = `${left}px`;
  tagPopover.style.top = `${top}px`;
  tagPopover.classList.remove('hidden');
  tagTextInput.focus();
}

function updateTagPreview() {
  const text = tagTextInput.value || 'preview';
  const color = tagColorInput.value;
  tagPreview.textContent = text;
  tagPreview.style.backgroundColor = color + '22';
  tagPreview.style.color = color;
  tagPreview.style.borderColor = color + '88';
  tagPreview.style.borderWidth = '1px';
  tagPreview.style.borderStyle = 'solid';
}

function closeTagPopover() {
  tagPopover.classList.add('hidden');
  tagEditId = null;
}

async function saveTag() {
  const a = accounts.find((x) => x.id === tagEditId);
  if (!a) { closeTagPopover(); return; }
  a.tagText = tagTextInput.value.trim();
  a.tagColor = tagColorInput.value;
  closeTagPopover();
  await save();
  renderTable();
  showToast('Tag saved', 'success');
}

// ─────────────────────────────────────────────────────────
// Settings modal
// ─────────────────────────────────────────────────────────
async function openSettings() {
  settingsOverlay.classList.remove('hidden');
  autoStartNotice.classList.add('hidden');

  // Load current auto-start state
  try {
    const result = await window.electronAPI.getAutoStart();
    if (result.devMode) {
      autoStartToggle.checked = false;
      autoStartToggle.disabled = true;
      devModeNotice.classList.remove('hidden');
    } else {
      autoStartToggle.checked = result.enabled;
      autoStartToggle.disabled = false;
      devModeNotice.classList.add('hidden');
    }
  } catch {
    autoStartToggle.disabled = true;
  }
}

function closeSettings() {
  settingsOverlay.classList.add('hidden');
  autoStartNotice.classList.add('hidden');
}

async function handleAutoStartToggle() {
  const enable = autoStartToggle.checked;
  autoStartToggle.disabled = true;
  autoStartNotice.classList.add('hidden');

  try {
    const result = await window.electronAPI.setAutoStart(enable);
    autoStartToggle.disabled = false;

    if (result.success) {
      autoStartToggle.checked = result.enabled;
      autoStartNotice.className = 'settings-notice';
      autoStartNotice.textContent = result.enabled
        ? '✓ App will launch automatically at Windows startup.'
        : '✓ Auto-start disabled. The app will not open at login.';
      autoStartNotice.classList.remove('hidden');
    } else {
      autoStartToggle.checked = !enable; // revert
      autoStartNotice.className = 'settings-notice error';
      autoStartNotice.textContent = `Failed to update auto-start: ${result.reason}`;
      autoStartNotice.classList.remove('hidden');
    }
  } catch (err) {
    autoStartToggle.checked = !enable;
    autoStartToggle.disabled = false;
    autoStartNotice.className = 'settings-notice error';
    autoStartNotice.textContent = `Error: ${err.message}`;
    autoStartNotice.classList.remove('hidden');
  }
}

// ─────────────────────────────────────────────────────────
// Account CRUD
// ─────────────────────────────────────────────────────────
function openModal() {
  patInput.value = '';
  hideModalError();
  modalOverlay.classList.remove('hidden');
  setTimeout(() => patInput.focus(), 80);
}

function closeModal() {
  modalOverlay.classList.add('hidden');
  setModalLoading(false);
}

function setModalLoading(loading) {
  modalSubmit.disabled = loading;
  modalSpinner.classList.toggle('hidden', !loading);
  modalBtnText.textContent = loading ? 'Fetching…' : 'Fetch & Connect';
}

function showModalError(msg) {
  modalError.textContent = msg;
  modalError.classList.remove('hidden');
}

function hideModalError() {
  modalError.classList.add('hidden');
}

async function submitAddAccount() {
  const pat = patInput.value.trim();
  if (!pat) { showModalError('Please enter your Personal Access Token.'); return; }

  hideModalError();
  setModalLoading(true);
  setStatus('Connecting to GitHub…');

  const result = await window.electronAPI.fetchGitHubUser({ pat });

  setModalLoading(false);

  if (!result.success) {
    showModalError(result.error || 'Failed to fetch account. Check your PAT and try again.');
    setStatus('Connection failed');
    return;
  }

  // Check for duplicate
  if (accounts.find((a) => a.username === result.data.username)) {
    showModalError(`Account "${result.data.username}" is already in your list.`);
    setStatus('Duplicate account');
    return;
  }

  const account = {
    id: genId(),
    pat,
    password: '',
    tagText: '',
    tagColor: '#388bfd',
    addedAt: new Date().toISOString(),
    lastRefreshed: new Date().toISOString(),
    ...result.data,
  };

  accounts.push(account);
  await save();
  renderTable();
  closeModal();
  setStatus(`Added ${account.username}`);
  showToast(`✓ ${account.username} connected!`, 'success');
}

async function deleteAccount(id) {
  const a = accounts.find((x) => x.id === id);
  if (!a) return;
  if (!confirm(`Remove "${a.username}" from the list? This cannot be undone.`)) return;
  accounts = accounts.filter((x) => x.id !== id);
  delete revealedPasswords[id];
  await save();
  renderTable();
  showToast(`${a.username} removed`, '');
}

async function refreshAccount(id) {
  const a = accounts.find((x) => x.id === id);
  if (!a || !a.pat) {
    showToast('No PAT stored — cannot refresh.', 'error');
    return;
  }

  setStatus(`Refreshing ${a.username}…`);

  // Visual feedback on the row
  const tr = accountsBody.querySelector(`tr[data-id="${id}"]`);
  if (tr) tr.classList.add('loading-row');

  const result = await window.electronAPI.fetchGitHubUser({ pat: a.pat });

  if (tr) tr.classList.remove('loading-row');

  if (!result.success) {
    showToast(`Refresh failed: ${result.error}`, 'error');
    setStatus('Refresh failed');
    return;
  }

  Object.assign(a, result.data, { lastRefreshed: new Date().toISOString() });
  await save();
  renderTable();
  setStatus(`Refreshed ${a.username}`);
  showToast(`✓ ${a.username} refreshed`, 'success');
}

async function refreshAll() {
  if (accounts.length === 0) { showToast('No accounts to refresh.', ''); return; }
  setStatus('Refreshing all accounts…');
  $('refreshAllBtn').disabled = true;

  let successCount = 0;
  let failCount = 0;

  for (const a of accounts) {
    if (!a.pat) { failCount++; continue; }
    const result = await window.electronAPI.fetchGitHubUser({ pat: a.pat });
    if (result.success) {
      Object.assign(a, result.data, { lastRefreshed: new Date().toISOString() });
      successCount++;
    } else {
      failCount++;
    }
  }

  await save();
  renderTable();
  $('refreshAllBtn').disabled = false;
  setStatus(`Refresh complete — ${successCount} ok${failCount ? `, ${failCount} failed` : ''}`);
  showToast(`Refreshed ${successCount} account${successCount !== 1 ? 's' : ''}${failCount ? ` (${failCount} failed)` : ''}`, failCount ? 'error' : 'success');
}

// ─────────────────────────────────────────────────────────
// Persistence
// ─────────────────────────────────────────────────────────
async function save() {
  await window.electronAPI.saveAccounts(accounts);
}

// ─────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

function setStatus(msg) {
  statusText.textContent = msg;
}

let toastTimer;
function showToast(msg, type = '') {
  clearTimeout(toastTimer);
  toastMsg.textContent = msg;
  toast.className = `toast${type ? ' ' + type : ''}`;
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 3500);
}

// ─────────────────────────────────────────────────────────
// Event listeners
// ─────────────────────────────────────────────────────────
$('addAccountBtn').addEventListener('click', openModal);
$('emptyAddBtn').addEventListener('click', openModal);
$('modalClose').addEventListener('click', closeModal);
$('modalCancel').addEventListener('click', closeModal);
$('modalSubmit').addEventListener('click', submitAddAccount);
$('refreshAllBtn').addEventListener('click', refreshAll);

// Settings
$('settingsBtn').addEventListener('click', openSettings);
$('settingsClose').addEventListener('click', closeSettings);
$('settingsDone').addEventListener('click', closeSettings);
$('settingsOverlay').addEventListener('click', (e) => { if (e.target === settingsOverlay) closeSettings(); });
autoStartToggle.addEventListener('change', handleAutoStartToggle);

patInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitAddAccount(); });

$('patLink').addEventListener('click', (e) => {
  e.preventDefault();
  window.electronAPI.openExternal('https://github.com/settings/tokens/new?scopes=read:user,user:email&description=GitHub%20Account%20Manager');
});

// PAT visibility toggle
$('patToggle').addEventListener('click', () => {
  const isPassword = patInput.type === 'password';
  patInput.type = isPassword ? 'text' : 'password';
});

// Close modal on overlay click
modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });

// Tag popover
tagColorInput.addEventListener('input', updateTagPreview);
tagTextInput.addEventListener('input', updateTagPreview);
$('tagSave').addEventListener('click', saveTag);
$('tagCancel').addEventListener('click', closeTagPopover);
tagTextInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveTag(); if (e.key === 'Escape') closeTagPopover(); });

// Close tag popover when clicking outside
document.addEventListener('click', (e) => {
  if (!tagPopover.classList.contains('hidden') && !tagPopover.contains(e.target) && !e.target.classList.contains('tag-pill')) {
    closeTagPopover();
  }
});

// Search
searchInput.addEventListener('input', renderTable);

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!modalOverlay.classList.contains('hidden')) closeModal();
    if (!settingsOverlay.classList.contains('hidden')) closeSettings();
    if (!tagPopover.classList.contains('hidden')) closeTagPopover();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    openModal();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === ',') {
    e.preventDefault();
    openSettings();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
    e.preventDefault();
    searchInput.focus();
    searchInput.select();
  }
});

// ─────────────────────────────────────────────────────────
// Boot
// ─────────────────────────────────────────────────────────
init();
