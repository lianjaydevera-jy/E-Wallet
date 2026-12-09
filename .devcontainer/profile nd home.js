/* ================= DATA LAYER =================
   Simulates a REST backend with localStorage. Money = integer centavos.
   Replace function bodies with fetch() calls for a real backend. */
const Wallet = (() => {
  const DB = 'ewallet.db', SES = 'ewallet.session', DAY = 864e5;
  const delay = (ms = 350) => new Promise(r => setTimeout(r, ms));
  const load = () => { try { return JSON.parse(localStorage.getItem(DB)); } catch { return null; } };
  const save = db => localStorage.setItem(DB, JSON.stringify(db));

  function seed() {
    const now = Date.now(), t = (n, type, who, amount, fee, status, ago) =>
      ({ id: 't_' + n, ref: 'EW' + (730000 + n), userId: 'u_1', type, counterparty: who, amount, fee, status, createdAt: now - ago });
    const db = {
      users: [{ id: 'u_1', email: 'YawakaJunel@ewallet.test', fullName: 'Junel Mayorga', displayName: 'Junel',
        contact: '09171234567', walletId: 'EW-1000-2345', status: 'Unverified', avatarColor: '#0f4c4a' }],
      wallets: { u_1: { balance: 1250000, currency: 'PHP' } },
      transactions: [
        t(1, 'cash_in', 'BDO Savings ••4821', 500000, 1500, 'completed', 30 * DAY),
        t(2, 'receive', 'Jay', 120000, 0, 'completed', 3 * DAY),
        t(3, 'send', 'Lian Jay', -45000, 0, 'completed', 2 * DAY),
        t(4, 'cash_out', 'GCash ••7712', -200000, 2500, 'pending', DAY),
        t(5, 'send', 'Jeff Jemar', -8050, 0, 'failed', 3600e3)]
    };
    save(db); return db;
  }
  const db = () => load() || seed();

  /* DEMO: auto-signs in the seeded user. When you build index.html, replace with: location.replace('index.html') */
  function requireSession() {
    if (!localStorage.getItem(SES)) localStorage.setItem(SES, 'u_1');
    return localStorage.getItem(SES);
  }

  const money = (minor, cur = 'PHP') =>
    new Intl.NumberFormat('en-PH', { style: 'currency', currency: cur }).format(minor / 100);
  const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  async function getAccount() {
    await delay(); const id = requireSession(), d = db();
    const user = d.users.find(u => u.id === id);
    if (!user) throw new Error('Session expired. Please log in again.');
    return { user, wallet: d.wallets[id] };
  }
  async function getRecentTransactions(limit = 5) {
    await delay(); const id = requireSession();
    return db().transactions.filter(t => t.userId === id).sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
  }
  /* Server-side validation mirror: never trust the client alone. */
  function validateProfile({ displayName, contact }) {
    const e = {};
    const n = (displayName || '').trim();
    if (n.length < 2 || n.length > 40) e.displayName = 'Enter a name between 2 and 40 characters.';
    if (!/^(09\d{9}|\+639\d{9})$/.test((contact || '').replace(/[\s-]/g, '')))
      e.contact = 'Enter a Philippine mobile number, like 09171234567.';
    return e;
  }
  async function updateProfile(input) {
    await delay(700);
    const errors = validateProfile(input);
    if (Object.keys(errors).length) throw Object.assign(new Error('Invalid profile'), { errors });
    const d = db(), u = d.users.find(x => x.id === requireSession());
    u.displayName = input.displayName.trim();
    u.contact = input.contact.replace(/[\s-]/g, '');
    if (/^#[0-9a-f]{6}$/i.test(input.avatarColor)) u.avatarColor = input.avatarColor;
    save(d); return u;
  }
  const logout = () => { localStorage.removeItem(SES); location.replace('index.html'); };

  return { getAccount, getRecentTransactions, updateProfile, validateProfile, logout, money, initials };
})();

/* ================= UI HELPERS ================= */
const $ = id => document.getElementById(id);
const UI = (() => {
  const NAV = [['#home', 'Home'], ['send.html', 'Send'], ['receive.html', 'Receive'], ['cash-in.html', 'Cash in'],
    ['cash-out.html', 'Cash out'], ['transaction.html', 'History'], ['#profile', 'Profile']];
  const MOBILE = ['#home', 'send.html', 'transaction.html', '#profile'];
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
const TYPES = { cash_in: 'Cash in', cash_out: 'Cash out', send: 'Sent to', receive: 'Received from' };
const STATUS = { completed: ['Completed', 'ok'], pending: ['Pending', 'pending'], failed: ['Failed', 'bad'] };

function txRow(t) {
  const [label, cls] = STATUS[t.status];
  const amtCls = t.status === 'failed' ? '' : t.amount > 0 ? 'pos' : 'neg';
  const sign = t.amount > 0 ? '+' : '−';
  return UI.el('div', { className: 'row' },
    UI.el('div', { className: 'main' },
      UI.el('div', { className: 'name', textContent: `${TYPES[t.type]} ${t.type.startsWith('cash') ? '' : t.counterparty}`.trim() }),
      UI.el('div', { className: 'meta' }, new Date(t.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) + ' ',
        UI.el('span', { className: 'chip ' + cls, textContent: label }))),
    UI.el('div', { className: 'val num ' + amtCls, textContent: sign + Wallet.money(Math.abs(t.amount)) }));
}

async function loadActivity() {
  const box = $('h-activity'); box.replaceChildren(...UI.skeleton(3)); box.setAttribute('aria-busy', 'true');
  try {
    const list = await Wallet.getRecentTransactions(5);
    box.replaceChildren(...(list.length ? list.map(txRow)
      : [UI.el('div', { className: 'empty' }, UI.el('p', { textContent: 'No transactions yet. Add money to get started.' }),
          UI.el('a', { className: 'link', href: 'cash-in.html', textContent: 'Cash in' }))]));
  } catch { box.replaceChildren(UI.errorBox('We couldn’t load your activity. Check your connection and try again.', loadActivity)); }
  box.setAttribute('aria-busy', 'false');
}

async function loadHome() {
  try {
    const { user, wallet } = await Wallet.getAccount();
    $('h-greet').textContent = user.displayName;
    const av = UI.avatar(user); av.href = '#profile'; av.setAttribute('aria-label', 'Open profile'); av.removeAttribute('aria-hidden');
    $('h-avatar').replaceChildren(av);
    $('h-bal').textContent = Wallet.money(wallet.balance, wallet.currency);
    $('h-wid').textContent = user.walletId; $('h-status').textContent = user.status;
  } catch (e) {
    $('h-bal').textContent = '—'; $('h-greet').textContent = 'Wallet unavailable';
    $('h-activity').before(UI.errorBox(e.message, () => location.reload()));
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

function fillProfile() {
  $('p-full').textContent = user.fullName; $('p-email').textContent = user.email; $('p-wid').textContent = user.walletId;
  const s = $('p-status'); s.textContent = user.status; s.className = 'chip ' + (user.status === 'Verified' ? 'ok' : 'pending');
  $('p-verify-hint').textContent = user.status === 'Verified' ? '' : 'Verify your account to raise your transfer limits.';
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
  const input = { displayName: $('displayName').value, contact: $('contact').value,
    avatarColor: (document.querySelector('[name=avatarColor]:checked') || {}).value };
  const errs = Wallet.validateProfile(input); setErrors(errs); $('p-msg').hidden = true;
  if (Object.keys(errs).length) return;
  btn.disabled = true; btn.textContent = 'Saving…';
  try { user = await Wallet.updateProfile(input); fillProfile(); say('Changes saved.', true); }
  catch (err) { err.errors ? setErrors(err.errors) : say('We couldn’t save your changes. Check your connection and try again.', false); }
  finally { btn.disabled = false; btn.textContent = 'Save changes'; }
});
$('p-logout').addEventListener('click', Wallet.logout);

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
