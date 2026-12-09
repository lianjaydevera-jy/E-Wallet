import {
  loadState,
  saveState,
  fmt,
  showFeedback,
  renderLedgerRows,
} from '/wallet.js';

export function sendMoney({ name, handle, amount, note, balance }) {
  if (!name) {
    return { ok: false, error: 'Please enter a recipient name.' };
  }
  if (isNaN(amount) || amount <= 0) {
    return { ok: false, error: 'Please enter an amount greater than $0.00.' };
  }
  if (amount > balance) {
    return {
      ok: false,
      error: `Insufficient funds. Available balance is $${fmt(balance)}.`,
    };
  }

  const cleanHandle =
    handle || `@${name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`;

  return {
    ok: true,
    transaction: {
      name,
      handle: cleanHandle,
      direction: 'sent',
      note: note || 'Direct transfer',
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

function renderSendPage() {
  document.getElementById('balance-display').textContent = `$${fmt(state.balance)}`;
  const sentTxs = state.transactions.filter((t) => t.direction === 'sent');
  const sentSum = sentTxs.reduce((sum, t) => sum + t.amount, 0);
  document.getElementById('sent-total').textContent = `-$${fmt(sentSum)}`;
  document.getElementById('sent-count').textContent = `${sentTxs.length} outgoing transfers`;
  renderLedgerRows(document.getElementById('sent-ledger-body'), state.transactions, 'sent');
}

const form = document.getElementById('send-form');
const nameEl = document.getElementById('send-name');
const handleEl = document.getElementById('send-handle');
const amountEl = document.getElementById('send-amount');
const noteEl = document.getElementById('send-note');
const feedbackEl = document.getElementById('send-feedback');

document.querySelectorAll('#recipient-chips .chip-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    nameEl.value = btn.dataset.name;
    handleEl.value = btn.dataset.handle;
  });
});

document.querySelectorAll('#amount-chips .chip-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    amountEl.value = btn.dataset.amount;
  });
});

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const result = sendMoney({
    name: nameEl.value.trim(),
    handle: handleEl.value.trim(),
    amount: parseFloat(amountEl.value),
    note: noteEl.value.trim(),
    balance: state.balance,
  });

  if (!result.ok) {
    showFeedback(feedbackEl, result.error, 'error');
    return;
  }

  state.balance = Number((state.balance - result.transaction.amount).toFixed(2));
  state.transactions.unshift(result.transaction);
  saveState(state);
  renderSendPage();

  showFeedback(
    feedbackEl,
    `Sent $${fmt(result.transaction.amount)} to ${result.transaction.name}.`,
    'success'
  );
  form.reset();
});

renderSendPage();
        
