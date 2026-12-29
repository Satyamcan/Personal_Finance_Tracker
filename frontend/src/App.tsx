import { useEffect, useState } from "react";

const API = "http://127.0.0.1:8000";

// Today's date as YYYY-MM-DD
const today = () => new Date().toLocaleDateString("en-CA");

type Transaction = {
  id: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  description: string;
  date: string;
};

type Summary = {
  total_income: number;
  total_expense: number;
  balance: number;
};

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("expense");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [date, setDate] = useState(today());
  const [month, setMonth] = useState(""); // "" means all months
  const [editingId, setEditingId] = useState<string | null>(null);

  // Get the latest data from FastAPI
  async function loadData() {
    const filter = month ? `?month=${month}` : "";
    try {
      const list = await fetch(`${API}/transactions${filter}`);
      const totals = await fetch(`${API}/summary${filter}`);
      if (!list.ok || !totals.ok) throw new Error();
      setTransactions(await list.json());
      setSummary(await totals.json());
      setError("");
    } catch {
      setError("Could not load data. Is FastAPI running?");
    }
  }

  // Load when the page opens and when the month changes
  useEffect(() => {
    loadData();
  }, [month]);

  function resetForm() {
    setEditingId(null);
    setAmount("");
    setType("expense");
    setCategory("");
    setDescription("");
    setDate(today());
  }

  // Put an existing transaction into the form
  function startEditing(t: Transaction) {
    setEditingId(t.id);
    setAmount(String(t.amount));
    setType(t.type);
    setCategory(t.category);
    setDescription(t.description);
    setDate(t.date);
  }

  async function saveTransaction(event: { preventDefault(): void }) {
    event.preventDefault(); // stop the page from reloading
    try {
      const url = editingId
        ? `${API}/transactions/${editingId}`
        : `${API}/transactions`;
      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, type, category, description, date }),
      });
      if (!response.ok) {
        setError("Not saved. Check the amount and category.");
        return;
      }
      resetForm();
      await loadData();
    } catch {
      setError("Could not save. Is FastAPI running?");
    }
  }

  async function deleteTransaction(id: string) {
    if (!window.confirm("Delete this transaction?")) return;
    try {
      const response = await fetch(`${API}/transactions/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setError("Could not delete.");
        return;
      }
      if (id === editingId) resetForm();
      await loadData();
    } catch {
      setError("Could not delete. Is FastAPI running?");
    }
  }

  return (
    <main style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
      <h1>Personal Finance Tracker</h1>

      <label>
        Month:{" "}
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </label>{" "}
      <button onClick={() => setMonth("")}>Show all</button>

      {summary && (
        <section>
          <h2>Balance: ₹{summary.balance}</h2>
          <p>
            Income: ₹{summary.total_income} | Expense: ₹{summary.total_expense}
          </p>
        </section>
      )}

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      <form
        onSubmit={saveTransaction}
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
      >
        <input
          type="number"
          step="0.01"
          min="0.01"
          placeholder="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <input
          placeholder="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          required
        />
        <input
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
        <button type="submit">
          {editingId ? "Save changes" : "Add transaction"}
        </button>
        {editingId && (
          <button type="button" onClick={resetForm}>
            Cancel
          </button>
        )}
      </form>

      <h2>Transactions</h2>
      {transactions.map((t) => (
        <p key={t.id}>
          {t.date} · {t.category} · {t.type === "income" ? "+" : "-"}₹{t.amount}{" "}
          {t.description && `(${t.description}) `}
          <button onClick={() => startEditing(t)}>Edit</button>{" "}
          <button onClick={() => deleteTransaction(t.id)}>Delete</button>
        </p>
      ))}
    </main>
  );
}
