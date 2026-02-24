const paymentMethods = [
  "Cash",
  "Insurance Cheques",
  "Visa",
  "Mastercard",
  "American Express",
  "Debit",
  "Rotessa PAD",
];

const storageKey = "reconciliation-history-v1";
const legacyStorageKey = "daily-reconciliation";

const paymentRows = document.getElementById("payment-rows");
const historyRows = document.getElementById("history-rows");
const terminalTotalEl = document.getElementById("terminal-total");
const softwareTotalEl = document.getElementById("software-total");
const differenceTotalEl = document.getElementById("difference-total");
const statusCard = document.getElementById("status-card");
const statusText = document.getElementById("status-text");
const issueList = document.getElementById("issue-list");
const saveButton = document.getElementById("save-btn");
const clearButton = document.getElementById("clear-btn");
const dateInput = document.getElementById("recon-date");

createRows();
loadInitialState();
recalculate();
renderHistory();

saveButton.addEventListener("click", saveClosing);
clearButton.addEventListener("click", clearForm);

function createRows() {
  paymentMethods.forEach((method, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${method}</td>
      <td><input id="terminal-${index}" type="number" min="0" step="0.01" placeholder="0.00" /></td>
      <td><input id="software-${index}" type="number" min="0" step="0.01" placeholder="0.00" /></td>
      <td id="diff-${index}">0.00</td>
    `;

    paymentRows.appendChild(row);

    row.querySelectorAll("input").forEach((input) => {
      input.addEventListener("input", recalculate);
    });
  });
}

function getValue(id) {
  const value = Number.parseFloat(document.getElementById(id).value);
  return Number.isFinite(value) ? value : 0;
}

function formatMoney(value) {
  return value.toFixed(2);
}

function summarizeCurrentTotals() {
  let terminalTotal = 0;
  let softwareTotal = 0;

  paymentMethods.forEach((_, index) => {
    terminalTotal += getValue(`terminal-${index}`);
    softwareTotal += getValue(`software-${index}`);
  });

  return {
    terminalTotal,
    softwareTotal,
    difference: terminalTotal - softwareTotal,
  };
}

function recalculate() {
  let terminalTotal = 0;
  let softwareTotal = 0;

  issueList.innerHTML = "";

  paymentMethods.forEach((method, index) => {
    const terminal = getValue(`terminal-${index}`);
    const software = getValue(`software-${index}`);
    const difference = terminal - software;

    terminalTotal += terminal;
    softwareTotal += software;

    const diffCell = document.getElementById(`diff-${index}`);
    diffCell.textContent = formatMoney(difference);
    diffCell.style.color = difference === 0 ? "inherit" : "var(--bad)";

    if (difference !== 0) {
      const item = document.createElement("li");
      item.textContent = `${method}: difference of $${formatMoney(difference)}`;
      issueList.appendChild(item);
    }
  });

  const totalDifference = terminalTotal - softwareTotal;
  terminalTotalEl.textContent = formatMoney(terminalTotal);
  softwareTotalEl.textContent = formatMoney(softwareTotal);
  differenceTotalEl.textContent = formatMoney(totalDifference);

  statusCard.classList.remove("ok", "warn");
  if (totalDifference === 0 && issueList.children.length === 0) {
    statusCard.classList.add("ok");
    statusText.textContent =
      "Reconciled: terminal totals match software totals across all payment methods.";
  } else {
    statusCard.classList.add("warn");
    statusText.textContent =
      "Discrepancies found: review the payment methods listed below before closing the day.";
  }
}

function getHistory() {
  const data = localStorage.getItem(storageKey);
  if (!data) return [];

  try {
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setHistory(history) {
  localStorage.setItem(storageKey, JSON.stringify(history));
}

function buildRecordFromForm() {
  const totals = summarizeCurrentTotals();
  return {
    date: dateInput.value,
    methods: paymentMethods.map((_, index) => ({
      terminal: document.getElementById(`terminal-${index}`).value,
      software: document.getElementById(`software-${index}`).value,
    })),
    totals,
    status: totals.difference === 0 ? "Reconciled" : "Mismatch",
    savedAt: new Date().toISOString(),
  };
}

function saveClosing() {
  if (!dateInput.value) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  const record = buildRecordFromForm();
  const history = getHistory();
  const existingIndex = history.findIndex((entry) => entry.date === record.date);

  if (existingIndex >= 0) {
    history[existingIndex] = record;
  } else {
    history.push(record);
  }

  history.sort((a, b) => b.date.localeCompare(a.date));
  setHistory(history);
  renderHistory();

  saveButton.textContent = "Saved";
  setTimeout(() => {
    saveButton.textContent = "Save Day Closing";
  }, 1000);
}

function loadInitialState() {
  dateInput.value = new Date().toISOString().slice(0, 10);
  migrateLegacySnapshot();

  const history = getHistory();
  const today = history.find((entry) => entry.date === dateInput.value);
  if (today) {
    loadRecord(today);
  }
}

function migrateLegacySnapshot() {
  const legacyRaw = localStorage.getItem(legacyStorageKey);
  if (!legacyRaw) return;

  try {
    const legacy = JSON.parse(legacyRaw);
    if (!legacy?.date || !Array.isArray(legacy?.methods)) return;

    const history = getHistory();
    const exists = history.some((entry) => entry.date === legacy.date);
    if (!exists) {
      const migrated = {
        date: legacy.date,
        methods: legacy.methods,
        totals: {
          terminalTotal: legacy.methods.reduce(
            (sum, item) => sum + (Number.parseFloat(item.terminal) || 0),
            0,
          ),
          softwareTotal: legacy.methods.reduce(
            (sum, item) => sum + (Number.parseFloat(item.software) || 0),
            0,
          ),
          difference:
            legacy.methods.reduce((sum, item) => sum + (Number.parseFloat(item.terminal) || 0), 0) -
            legacy.methods.reduce((sum, item) => sum + (Number.parseFloat(item.software) || 0), 0),
        },
        status: "Migrated",
        savedAt: new Date().toISOString(),
      };
      history.push(migrated);
      setHistory(history);
    }
  } catch {
    // ignore invalid legacy state
  }

  localStorage.removeItem(legacyStorageKey);
}

function loadRecord(record) {
  dateInput.value = record.date;
  record.methods.forEach((method, index) => {
    const terminalInput = document.getElementById(`terminal-${index}`);
    const softwareInput = document.getElementById(`software-${index}`);
    if (terminalInput) terminalInput.value = method.terminal ?? "";
    if (softwareInput) softwareInput.value = method.software ?? "";
  });
  recalculate();
}

function clearForm() {
  paymentMethods.forEach((_, index) => {
    document.getElementById(`terminal-${index}`).value = "";
    document.getElementById(`software-${index}`).value = "";
  });

  recalculate();
}

function renderHistory() {
  const history = getHistory();
  historyRows.innerHTML = "";

  if (history.length === 0) {
    historyRows.innerHTML = '<tr><td colspan="6" class="empty-history">No closings saved yet.</td></tr>';
    return;
  }

  history.forEach((entry) => {
    const row = document.createElement("tr");
    const statusClass = entry.totals?.difference === 0 ? "status-good" : "status-bad";

    row.innerHTML = `
      <td>${entry.date}</td>
      <td>${formatMoney(entry.totals?.terminalTotal || 0)}</td>
      <td>${formatMoney(entry.totals?.softwareTotal || 0)}</td>
      <td>${formatMoney(entry.totals?.difference || 0)}</td>
      <td class="${statusClass}">${entry.status}</td>
      <td class="history-actions">
        <button type="button" class="small" data-load-date="${entry.date}">Load</button>
        <button type="button" class="small secondary" data-delete-date="${entry.date}">Delete</button>
      </td>
    `;

    historyRows.appendChild(row);
  });

  historyRows.querySelectorAll("[data-load-date]").forEach((button) => {
    button.addEventListener("click", () => {
      const date = button.getAttribute("data-load-date");
      const record = getHistory().find((entry) => entry.date === date);
      if (record) loadRecord(record);
    });
  });

  historyRows.querySelectorAll("[data-delete-date]").forEach((button) => {
    button.addEventListener("click", () => {
      const date = button.getAttribute("data-delete-date");
      const nextHistory = getHistory().filter((entry) => entry.date !== date);
      setHistory(nextHistory);
      renderHistory();
    });
  });
}
