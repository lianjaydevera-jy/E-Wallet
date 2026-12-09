import {
  loadState,
  saveState,
  fmt,
  showFeedback,
  renderLedgerRows,
} from '/wallet.js';

export function receiveMoney({ name, amount, note }) {
  if (!name) {
    return { ok: false, error: 'Please enter who is sending the payment.' };
  }
  if (isNaN(amount) || amount <= 0) {
    return { ok: false, error: 'Please enter an amount greater than $0.00.' };
  }

  const cleanHandle = `@${name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`;

  return {
    ok: true,
    transaction: {
      name,
      handle: cleanHandle,
      direction: 'received',
      note: note || 'Incoming payment',
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      amount,
    },
  };
}

let state = loadState();

function renderReceivePage() {
  document.getElementById('balance-display').textContent = `$${fmt(state.balance)}`;
  const receivedTxs = state.transactions.filter((t) => t.direction === 'received');
  const receivedSum = receivedTxs.reduce((sum, t) => sum + t.amount, 0);
  document.getElementById('received-total').textContent = `+$${fmt(receivedSum)}`;
  document.getElementById('received-count').textContent = `${receivedTxs.length} incoming transfers`;
  renderLedgerRows(document.getElementById('received-ledger-body'), state.transactions, 'received');
}

const form = document.getElementById('receive-form');
const nameEl = document.getElementById('receive-name');
const amountEl = document.getElementById('receive-amount');
const noteEl = document.getElementById('receive-note');
const feedbackEl = document.getElementById('receive-feedback');
const copyBtn = document.getElementById('copy-link-btn');
const payLinkInput = document.getElementById('pay-link-input');

copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(payLinkInput.value);
  } catch {}
  copyBtn.textContent = 'Copied';
  setTimeout(() => {
    copyBtn.textContent = 'Copy Link';
  }, 1600);
});

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const result = receiveMoney({
    name: nameEl.value.trim(),
    amount: parseFloat(amountEl.value),
    note: noteEl.value.trim(),
  });

  if (!result.ok) {
    showFeedback(feedbackEl, result.error, 'error');
    return;
  }

  state.balance = Number((state.balance + result.transaction.amount).toFixed(2));
  state.transactions.unshift(result.transaction);
  saveState(state);
  renderReceivePage();

  showFeedback(
    feedbackEl,
    `Received $${fmt(result.transaction.amount)} from ${result.transaction.name}.`,
    'success'
  );
  form.reset();
});

renderReceivePage();
