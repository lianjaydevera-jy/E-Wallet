import { loadAccountState, updateProfile as saveProfile, signOut } from "../account-store.js";
import { loadState as loadCashWalletState, formatMoney as formatCashMoney } from "../cash-wallet.js";

const Wallet = (() => {
  const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const ID_TYPES = ['PhilSys National ID', 'Driver’s License', 'Passport', 'UMID', 'Postal ID'];

  async function getAccount() {
    const account = await loadAccountState();
    return { user: account.user, wallet: account.wallet };
  }
  async function getRecentTransactions(limit = 5) {
    const { transactions } = await loadCashWalletState();
    return [...transactions]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limit);
  }
  function validateProfile({ displayName, contact }) {
    const e = {};
    const n = (displayName || '').trim();
    if (n.length < 2 || n.length > 40) e.displayName = 'Enter a name between 2 and 40 characters.';
    if (!/^(09\d{9}|\+639\d{9})$/.test((contact || '').replace(/[\s-]/g, '')))
      e.contact = 'Enter a Philippine mobile number, like 09171234567.';
    return e;
  }
  async function updateProfile(input) {
    const errors = validateProfile(input);
    if (Object.keys(errors).length) throw Object.assign(new Error('Invalid profile'), { errors });
    return saveProfile(input);
  }

  /* Simulated verification: nothing is uploaded and the full ID number is never stored. */
  function validateVerification({ idType, idNumber, confirmed }) {
    const e = {};
    if (!ID_TYPES.includes(idType)) e.idType = 'Choose an ID type.';
    if (!/^[A-Za-z0-9]{6,20}$/.test((idNumber || '').replace(/[\s-]/g, '')))
      e.idNumber = 'Enter 6 to 20 letters or numbers from your ID.';
    if (!confirmed) e.confirmed = 'Please confirm the details match your ID.';
    return e;
  }
  async function verifyAccount(current, input) {
    const errors = validateVerification(input);
    if (Object.keys(errors).length) throw Object.assign(new Error('Invalid verification'), { errors });
    await new Promise(resolve => setTimeout(resolve, 900));           // simulated review
    const saved = await saveProfile({
      displayName: current.displayName,
      contact: current.contact,
      avatarColor: current.avatarColor,
      status: 'Verified',
      verification: {
        idType: input.idType,
        idLast4: input.idNumber.replace(/[\s-]/g, '').slice(-4),
        verifiedAt: new Date().toISOString()
      }
    });
    if (saved.status !== 'Verified')
      throw new Error('Verification was not saved. account-store.js must save the status field.');
    return saved;
  }

  const logout = async () => {
    if (!window.confirm('Are you sure you want to log out?')) return;
    await signOut();
    location.replace('../login/index.html');
  };

  return { getAccount, getRecentTransactions, updateProfile, validateProfile, validateVerification,
    verifyAccount, logout, initials, ID_TYPES };
})();

/* ================= UI HELPERS ================= */
const $ = id => document.getElementById(id);
const UI = (() => {
  const NAV = [['#home', 'Home'], ['../sendreceive/send.html', 'Send'], ['../sendreceive/receive.html', 'Receive'],
  ['../cash-inOut/cash-in.html', 'Cash in'], ['../cash-inOut/cash-out.html', 'Cash out'],
  ['../transaction/transaction.html', 'History'], ['#profile', 'Profile']];
  const MOBILE = ['#home', '../sendreceive/send.html', '../transaction/transaction.html', '#profile'];
  function el(tag, props = {}, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    kids.forEach(k => n.append(k)); return n;
  }
  const renderNav = () => $('nav').replaceChildren(...NAV.map(([href, label]) =>
    el('a', { href, textContent: label, className: MOBILE.includes(href) ? '' : 'more' })));
  const setActive = hash => $('nav').querySelectorAll('a').forEach(a =>
    a.getAttribute('href') === hash ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const avatar = (user, cls = '') => {
    const a = el('a', { className: 'avatar ' + cls, textContent: Wallet.initials(user.displayName || user.fullName) });
    a.style.background = user.avatarColor; a.setAttribute('aria-hidden', 'true'); return a;
  };
  const skeleton = n => Array.from({ length: n }, () => el('div', { className: 'skel' }));
  function errorBox(msg, retry) {
    const box = el('div', { className: 'error', role: 'alert' }, el('p', { textContent: msg }));
    if (retry) box.append(el('button', { className: 'btn ghost', type: 'button', textContent: 'Try again', onclick: retry }));
    return box;
  }
  return { el, renderNav, setActive, avatar, skeleton, errorBox };
})();

/* ================= HOME VIEW ================= */
const TYPES = { cash_in: 'Cash in', cash_out: 'Cash out', send: 'Sent', receive: 'Received' };
const STATUS = { completed: ['Completed', 'ok'], pending: ['Pending', 'pending'], failed: ['Failed', 'bad'] };

function txRow(t) {
  const isIncoming = t.type === 'cash_in' || t.type === 'receive';
  const amount = Number(t.amount) || 0;
  const statusKey = String(t.status || 'unknown').toLowerCase();
  const [label, cls] = STATUS[statusKey] || [t.status || 'Unknown', ''];
  const title = t.type === 'send'
    ? `Sent to ${t.counterparty || 'recipient'}`
    : t.type === 'receive'
      ? `Received from ${t.counterparty || 'sender'}`
      : `${TYPES[t.type] || t.type}${t.method ? ` via ${t.method}` : ''}`;
  const date = new Date(t.createdAt || t.date);
  const dateLabel = Number.isNaN(date.getTime())
    ? t.date || 'Date unavailable'
    : date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });

  return UI.el('div', { className: 'row' },
    UI.el('div', { className: 'main' },
      UI.el('div', { className: 'name', textContent: title }),
      UI.el('div', { className: 'meta' }, dateLabel + ' ',
        UI.el('span', { className: 'chip ' + cls, textContent: label }))),
    UI.el('div', { className: `val num ${isIncoming ? 'pos' : 'neg'}`, textContent: `${isIncoming ? '+' : '−'}${formatCashMoney(Math.abs(amount))}` }));
}

async function loadActivity() {
  const box = $('h-activity'); box.replaceChildren(...UI.skeleton(3)); box.setAttribute('aria-busy', 'true');
  try {
    const list = await Wallet.getRecentTransactions(5);
    box.replaceChildren(...(list.length ? list.map(txRow)
      : [UI.el('div', { className: 'empty' }, UI.el('p', { textContent: 'No wallet activity yet.' }),
        UI.el('a', { className: 'link', href: '../cash-inOut/cash-in.html', textContent: 'Cash in' }))]));
  } catch (error) {
    box.replaceChildren(UI.errorBox(
      `Could not load wallet activity: ${error.message}`,
      loadActivity
    ));
  }
  box.setAttribute('aria-busy', 'false');
}

/* Unverified users get a "Verify now" link inside the status chip. */
function renderHomeStatus(account) {
  const chip = $('h-status');
  if (account.status === 'Verified') chip.textContent = 'Verified';
  else chip.replaceChildren(UI.el('a', { href: '#profile', textContent: `${account.status} · Verify now` }));
}

async function loadHome() {
  try {
    const { user, wallet } = await Wallet.getAccount();
    $('h-greet').textContent = user.displayName;
    const av = UI.avatar(user); av.href = '#profile'; av.setAttribute('aria-label', 'Open profile'); av.removeAttribute('aria-hidden');
    $('h-avatar').replaceChildren(av);
    $('h-bal').textContent = formatCashMoney(wallet.balance);
    $('h-wid').textContent = user.walletId; renderHomeStatus(user);
  } catch (e) {
    $('h-bal').textContent = '—'; $('h-greet').textContent = 'Wallet unavailable';
    $('h-activity').replaceChildren(UI.errorBox(e.message, () => location.reload()));
    $('h-activity').setAttribute('aria-busy', 'false');
    return;
  }
  loadActivity();
}

/* ================= PROFILE VIEW ================= */
const COLORS = [['#0f4c4a', 'Teal'], ['#1d4ed8', 'Blue'], ['#7c3aed', 'Violet'], ['#be185d', 'Pink'], ['#b45309', 'Amber'], ['#374151', 'Slate']];
let user = null;

const paintAvatar = () => $('p-avatar').replaceChildren(UI.avatar(user, 'lg'));
function setErrors(errs = {}) {
  ['displayName', 'contact'].forEach(k => {
    $(k + '-e').textContent = errs[k] || '';
    $(k).setAttribute('aria-invalid', errs[k] ? 'true' : 'false');
  });
  const first = Object.keys(errs)[0]; if (first) $(first).focus();
}
function say(text, ok) { const m = $('p-msg'); m.hidden = false; m.textContent = text; m.style.color = ok ? 'var(--pos)' : 'var(--neg)'; }

/* Status chip + verification card. Does not touch the edit form, so unsaved edits are kept. */
function renderStatus() {
  const verified = user.status === 'Verified';
  const s = $('p-status'); s.textContent = user.status; s.className = 'chip ' + (verified ? 'ok' : 'pending');
  const v = user.verification;
  $('ver-text').textContent = verified
    ? `Your account is verified${v ? ` with ${v.idType} ending in ${v.idLast4}` : ''}.`
    : 'Verify your account with a government ID to raise your transfer limits.';
  $('ver-open').hidden = verified;
}

function fillProfile() {
  $('p-full').textContent = user.fullName; $('p-email').textContent = user.email; $('p-wid').textContent = user.walletId;
  renderStatus();
  $('displayName').value = user.displayName; $('contact').value = user.contact;
  $('p-swatches').replaceChildren(...COLORS.flatMap(([hex, name]) => {
    const input = UI.el('input', { type: 'radio', name: 'avatarColor', id: 'c' + hex.slice(1), value: hex, checked: hex === user.avatarColor });
    input.addEventListener('change', () => { user.avatarColor = hex; paintAvatar(); });
    const label = UI.el('label', { htmlFor: input.id }, UI.el('span', { className: 'sr', textContent: name }));
    label.style.background = hex; return [input, label];
  }));
  paintAvatar();
}

async function loadProfile() {
  try { user = (await Wallet.getAccount()).user; $('p-form').hidden = false; $('p-load-err').replaceChildren(); fillProfile(); }
  catch (e) { $('p-load-err').replaceChildren(UI.errorBox(e.message, () => location.reload())); $('p-form').hidden = true; }
}

$('p-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('p-save'); if (btn.disabled) return;           // double-submit guard
  const input = {
    displayName: $('displayName').value, contact: $('contact').value,
    avatarColor: (document.querySelector('[name=avatarColor]:checked') || {}).value
  };
  const errs = Wallet.validateProfile(input); setErrors(errs); $('p-msg').hidden = true;
  if (Object.keys(errs).length) return;
  btn.disabled = true; btn.textContent = 'Saving…';
  try { user = await Wallet.updateProfile(input); fillProfile(); say('Changes saved.', true); }
  catch (err) { err.errors ? setErrors(err.errors) : say('We couldn’t save your changes. Check your connection and try again.', false); }
  finally { btn.disabled = false; btn.textContent = 'Save changes'; }
});
$('p-logout').addEventListener('click', async () => {
  const button = $('p-logout');
  button.disabled = true;
  try {
    await Wallet.logout();
  } catch (error) {
    say(error.message || 'Could not log out. Please try again.', false);
  } finally {
    button.disabled = false;
  }
});

/* ================= VERIFICATION ================= */
const verDialog = $('ver-dialog');
const verFields = ['idType', 'idNumber', 'confirmed'];

$('ver-idType').replaceChildren(
  UI.el('option', { value: '', textContent: 'Choose an ID type' }),
  ...Wallet.ID_TYPES.map(t => UI.el('option', { value: t, textContent: t }))
);

function setVerErrors(errs = {}) {
  verFields.forEach(k => {
    $(`ver-${k}-e`).textContent = errs[k] || '';
    $(`ver-${k}`).setAttribute('aria-invalid', errs[k] ? 'true' : 'false');
  });
  const first = verFields.find(k => errs[k]); if (first) $(`ver-${first}`).focus();
}

$('ver-open').addEventListener('click', () => {
  $('ver-form').reset(); setVerErrors(); $('ver-msg').hidden = true;
  verDialog.showModal();
});
$('ver-cancel').addEventListener('click', () => verDialog.close());

$('ver-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('ver-submit'); if (btn.disabled) return;       // double-submit guard
  const input = { idType: $('ver-idType').value, idNumber: $('ver-idNumber').value, confirmed: $('ver-confirmed').checked };
  const errs = Wallet.validateVerification(input); setVerErrors(errs); $('ver-msg').hidden = true;
  if (Object.keys(errs).length) return;
  btn.disabled = true; btn.textContent = 'Verifying…';
  try {
    user = await Wallet.verifyAccount(user, input);
    renderStatus(); verDialog.close(); say('Your account is now verified.', true);
  } catch (err) {
    if (err.errors) setVerErrors(err.errors);
    else { const m = $('ver-msg'); m.hidden = false; m.style.color = 'var(--neg)'; m.textContent = err.message || 'Verification failed. Please try again.'; }
  } finally { btn.disabled = false; btn.textContent = 'Submit for verification'; }
});

/* ================= ROUTER ================= */
function route() {
  const view = location.hash === '#profile' ? 'profile' : 'home';
  $('view-home').hidden = view !== 'home';
  $('view-profile').hidden = view !== 'profile';
  UI.setActive('#' + view);
  window.scrollTo(0, 0);
  view === 'home' ? loadHome() : loadProfile();
}
UI.renderNav();
window.addEventListener('hashchange', route);
route();
