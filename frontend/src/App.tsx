import { useEffect, useState } from "react";

const API = "http://127.0.0.1:8000";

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

  // Get the latest data from FastAPI
  async function loadData() {
    try {
      const list = await fetch(`${API}/transactions`);
      const totals = await fetch(`${API}/summary`);
      if (!list.ok || !totals.ok) throw new Error();
      setTransactions(await list.json());
      setSummary(await totals.json());
      setError("");
    } catch {
      setError("Could not load data. Is FastAPI running?");
    }
  }

  // Load once when the page opens
  useEffect(() => {
    loadData();
  }, []);

  async function addTransaction(event: { preventDefault(): void }) {
    event.preventDefault(); // stop the page from reloading
    try {
      const response = await fetch(`${API}/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, type, category, description }),
      });
      if (!response.ok) {
        setError("Not saved. Check the amount and category.");
        return;
      }
      setAmount("");
      setCategory("");
      setDescription("");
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
      await loadData();
    } catch {
      setError("Could not delete. Is FastAPI running?");
    }
  }

  return (
    <main style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
      <h1>Personal Finance Tracker</h1>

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
        onSubmit={addTransaction}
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
        <button type="submit">Add transaction</button>
      </form>

      <h2>Transactions</h2>
      {transactions.map((t) => (
        <p key={t.id}>
          {t.date} · {t.category} · {t.type === "income" ? "+" : "-"}₹{t.amount}{" "}
          {t.description && `(${t.description}) `}
          <button onClick={() => deleteTransaction(t.id)}>Delete</button>
        </p>
      ))}
    </main>
  );
}
