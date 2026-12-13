import {
  addTransaction,
  amountToCentavos,
  formatMoney,
  loadState,
  renderLedgerRows,
  showFeedback
} from "../cash-wallet.js";

let state = null;
const form = document.getElementById("send-form");
const nameEl = document.getElementById("send-name");
const handleEl = document.getElementById("send-handle");
const amountEl = document.getElementById("send-amount");
const noteEl = document.getElementById("send-note");
const feedbackEl = document.getElementById("send-feedback");
const submitButton = form.querySelector('button[type="submit"]');

/* Receipt dialog elements */
const receiptDialog = document.getElementById("receipt-dialog");
const receiptFields = {
  status: document.getElementById("receipt-status"),
  ref: document.getElementById("receipt-ref"),
  date: document.getElementById("receipt-date"),
  to: document.getElementById("receipt-to"),
  note: document.getElementById("receipt-note"),
  amount: document.getElementById("receipt-amount"),
  fee: document.getElementById("receipt-fee"),
  total: document.getElementById("receipt-total")
};

function renderSendPage() {
  document.getElementById("balance-display").textContent = formatMoney(state.balance);
  const sentTransactions = state.transactions.filter(transaction => transaction.type === "send");
  const sentTotal = sentTransactions.reduce((sum, transaction) => sum + transaction.amount, 0);

  document.getElementById("sent-total").textContent = `−${formatMoney(sentTotal)}`;
  document.getElementById("sent-count").textContent =
    `${sentTransactions.length} outgoing transfers`;
  renderLedgerRows(
    document.getElementById("sent-ledger-body"),
    state.transactions,
    "send"
  );
}

/* The transaction that was just saved = the one whose id was not in the list before. */
function findNewTransaction(knownIds, transactions) {
  return transactions.find(transaction => !knownIds.has(transaction.id)) || null;
}

function showReceipt(transaction, details) {
  const fee = Number(transaction?.fee) || 0;
  const reference = transaction?.reference || transaction?.ref || transaction?.id
    || `TXN-${Date.now().toString(36).toUpperCase()}`;
  const when = new Date(transaction?.createdAt || transaction?.date || transaction?.timestamp || Date.now());

  receiptFields.status.textContent = transaction?.status || "completed";
  receiptFields.ref.textContent = reference;
  receiptFields.date.textContent = when.toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
  receiptFields.to.textContent = details.recipient;
  receiptFields.note.textContent = details.note;
  receiptFields.amount.textContent = formatMoney(details.amount);
  receiptFields.fee.textContent = formatMoney(fee);
  receiptFields.total.textContent = formatMoney(details.amount + fee);
  receiptDialog.showModal();
}

document.getElementById("receipt-close").addEventListener("click", () => receiptDialog.close());
document.getElementById("receipt-print").addEventListener("click", () => window.print());

document.querySelectorAll("#recipient-chips .chip-btn").forEach(button => {
  button.addEventListener("click", () => {
    nameEl.value = button.dataset.name;
    handleEl.value = button.dataset.handle;
  });
});

document.querySelectorAll("#amount-chips .chip-btn").forEach(button => {
  button.addEventListener("click", () => {
    amountEl.value = button.dataset.amount;
  });
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submitButton.disabled) return;

  const name = nameEl.value.trim();
  const handle = handleEl.value.trim();
  const amount = amountToCentavos(amountEl.value);
  const note = noteEl.value.trim();

  if (!name) {
    showFeedback(feedbackEl, "Please enter a recipient name.", "error");
    return;
  }
  if (!amount) {
    showFeedback(feedbackEl, "Please enter an amount greater than ₱0.00.", "error");
    return;
  }

  submitButton.disabled = true;
  try {
    const knownIds = new Set(state.transactions.map(transaction => transaction.id));
    const recipient = `${name}${handle ? ` (${handle})` : ""}`;
    const result = await addTransaction(
      state,
      "send",
      "Altkansya transfer",
      amount,
      {
        counterparty: recipient,
        note: note || "Direct transfer"
      }
    );

    if (!result.ok) {
      showFeedback(feedbackEl, result.error, "error");
      return;
    }

    state = result.state;
    renderSendPage();
    showFeedback(feedbackEl, `Sent ${formatMoney(amount)} to ${name}.`, "success");
    showReceipt(
      result.transaction || findNewTransaction(knownIds, state.transactions),
      { recipient, amount, note: note || "Direct transfer" }
    );
    form.reset();
  } catch (error) {
    showFeedback(feedbackEl, error.message || "Could not save this transfer.", "error");
  } finally {
    submitButton.disabled = false;
  }
});

async function initializeSendPage() {
  submitButton.disabled = true;
  try {
    state = await loadState();
    renderSendPage();
    submitButton.disabled = false;
  } catch (error) {
    showFeedback(feedbackEl, error.message || "Could not load wallet data.", "error");
  }
}

initializeSendPage();
