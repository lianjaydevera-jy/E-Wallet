
import {
  loadState,
  formatMoney,
  amountToCentavos,
  addTransaction,
  showFeedback,
  renderTransactions
} from "./cash-wallet.js";

let state = loadState();

const form = document.getElementById("cash-out-form");
const methodEl = document.getElementById("cash-out-method");
const amountEl = document.getElementById("cash-out-amount");
const feedbackEl = document.getElementById("cash-out-feedback");

function renderCashOutPage() {
  document.getElementById("balance-display").textContent =
    formatMoney(state.balance);

  const transactions = state.transactions.filter(
    transaction => transaction.type === "cash_out"
  );

  const total = transactions.reduce(
    (sum, transaction) => sum + transaction.amount,
    0
  );

  document.getElementById("cash-out-total").textContent =
    formatMoney(total);

  document.getElementById("cash-out-count").textContent =
    `${transactions.length} withdrawals`;

  renderTransactions(
    document.getElementById("cash-out-ledger"),
    state.transactions,
    "cash_out"
  );
}

form.addEventListener("submit", event => {
  event.preventDefault();

  const method = methodEl.value;
  const amount = amountToCentavos(amountEl.value);

  if (!method) {
    showFeedback(
      feedbackEl,
      "Please select a withdrawal method.",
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

  if (amount > state.balance) {
    showFeedback(
      feedbackEl,
      `Insufficient funds. Your available balance is ${formatMoney(state.balance)}.`,
      "error"
    );
    return;
  }

  const result = addTransaction(
    state,
    "cash_out",
    method,
    amount
  );

  if (!result.ok) {
    showFeedback(feedbackEl, result.error, "error");
    return;
  }

  showFeedback(
    feedbackEl,
    `Successfully withdrew ${formatMoney(amount)} through ${method}.`,
    "success"
  );

  form.reset();
  renderCashOutPage();
});

renderCashOutPage();