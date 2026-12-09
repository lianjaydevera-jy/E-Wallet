
const STORAGE_KEY = "altkansya.cash.wallet";

const INITIAL_STATE = {
  balance: 1250000, // ₱12,500.00 in centavos
  transactions: []
};

export function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      const state = JSON.parse(saved);

      if (
        typeof state.balance === "number" &&
        Array.isArray(state.transactions)
      ) {
        return state;
      }
    }
  } catch (error) {
    console.error("Could not load wallet:", error);
  }

  saveState(INITIAL_STATE);
  return { ...INITIAL_STATE, transactions: [] };
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function formatMoney(centavos) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP"
  }).format(centavos / 100);
}

export function amountToCentavos(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }

  return Math.round(amount * 100);
}

export function addTransaction(state, type, method, amount) {
  const transaction = {
    id: Date.now().toString(),
    type,
    method,
    amount,
    status: "Completed",
    date: new Date().toLocaleString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    })
  };

  if (type === "cash_in") {
    state.balance += amount;
  } else if (type === "cash_out") {
    if (amount > state.balance) {
      return {
        ok: false,
        error: "Insufficient wallet balance."
      };
    }

    state.balance -= amount;
  } else {
    return {
      ok: false,
      error: "Invalid transaction type."
    };
  }

  state.transactions.unshift(transaction);
  saveState(state);

  return { ok: true, transaction };
}

export function showFeedback(element, message, type) {
  element.textContent = message;
  element.className = `feedback is-visible feedback--${type}`;
}

export function renderTransactions(element, transactions, type) {
  element.innerHTML = "";

  const filtered = transactions.filter(
    transaction => transaction.type === type
  );

  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 4;
    cell.textContent = "No transactions yet.";
    cell.style.textAlign = "center";

    row.appendChild(cell);
    element.appendChild(row);
    return;
  }

  filtered.forEach(transaction => {
    const row = document.createElement("tr");

    const methodCell = document.createElement("td");
    methodCell.textContent = transaction.method;

    const dateCell = document.createElement("td");
    dateCell.textContent = transaction.date;

    const statusCell = document.createElement("td");
    statusCell.textContent = transaction.status;

    const amountCell = document.createElement("td");
    amountCell.className = "text-right";
    amountCell.textContent =
      (type === "cash_in" ? "+" : "-") +
      formatMoney(transaction.amount);

    amountCell.classList.add(
      type === "cash_in" ? "amount-in" : "amount-out"
    );

    row.append(methodCell, dateCell, statusCell, amountCell);
    element.appendChild(row);
  });
}