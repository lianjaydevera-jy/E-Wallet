
import {
  loadState,
  formatMoney,
  amountToCentavos,
  addTransaction,
  showFeedback,
  renderTransactions
} from "./cash-wallet.js";

let state = loadState();

const form = document.getElementById("cash-in-form");
const methodEl = document.getElementById("cash-in-method");
const amountEl = document.getElementById("cash-in-amount");
const feedbackEl = document.getElementById("cash-in-feedback");

function renderCashInPage() {
  document.getElementById("balance-display").textContent =
    formatMoney(state.balance);

  const transactions = state.transactions.filter(
    transaction => transaction.type === "cash_in"
  );

  const total = transactions.reduce(
    (sum, transaction) => sum + transaction.amount,
    0
  );

  document.getElementById("cash-in-total").textContent =
    formatMoney(total);

  document.getElementById("cash-in-count").textContent =
    `${transactions.length} deposits`;

  renderTransactions(
    document.getElementById("cash-in-ledger"),
    state.transactions,
    "cash_in"
  );
}

form.addEventListener("submit", event => {
  event.preventDefault();

  const method = methodEl.value;
  const amount = amountToCentavos(amountEl.value);

  if (!method) {
    showFeedback(
      feedbackEl,
      "Please select a deposit method.",
      "error"
    );
    return;
  }

  if (amount <= 0) {
    showFeedback(
      feedbackEl,
      "Please enter a valid amount.",
      "error"
    );
    return;
  }

  const result = addTransaction(
    state,
    "cash_in",
    method,
    amount
  );

  if (!result.ok) {
    showFeedback(feedbackEl, result.error, "error");
    return;
  }

  showFeedback(
    feedbackEl,
    `Successfully added ${formatMoney(amount)} through ${method}.`,
    "success"
  );

  form.reset();
  renderCashInPage();
});

renderCashInPage();