import datetime as dt
import sqlite3
from contextlib import closing
from decimal import Decimal
from pathlib import Path
from typing import Literal, Optional
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

# The database file is created next to main.py
DB_FILE = Path(__file__).parent / "finance.db"

# A month looks like 2026-12
MONTH_PATTERN = r"^\d{4}-(0[1-9]|1[0-2])$"

app = FastAPI(title="Personal Finance Tracker API")

# Lets the React website (on your computer) call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TransactionInput(BaseModel):
    """What the user sends. The server adds the id."""

    model_config = ConfigDict(str_strip_whitespace=True)

    amount: Decimal = Field(gt=0, le=1_000_000_000, decimal_places=2)
    type: Literal["income", "expense"]
    category: str = Field(min_length=1)
    description: str = ""
    date: dt.date = Field(default_factory=dt.date.today)


def run_query(sql, values=()):
    """Run one SQL command. Return the rows and the number of rows changed."""
    with closing(sqlite3.connect(DB_FILE)) as connection:
        connection.row_factory = sqlite3.Row
        with connection:  # saves the changes
            cursor = connection.execute(sql, values)
            return cursor.fetchall(), cursor.rowcount


# Amounts are stored as whole paise (10.50 -> 1050) to stay exact
def create_table():
    run_query("""
        CREATE TABLE IF NOT EXISTS transactions (
            id TEXT PRIMARY KEY,
            amount INTEGER NOT NULL,
            type TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            date TEXT NOT NULL
        )
    """)

create_table()



def to_values(data: TransactionInput):
    return (int(data.amount * 100), data.type, data.category,
            data.description, data.date.isoformat())


def to_dict(row):
    item = dict(row)
    item["amount"] = Decimal(item["amount"]) / 100
    return item


def find_rows(month):
    if month:
        rows, _ = run_query(
            "SELECT * FROM transactions WHERE date LIKE ? ORDER BY date DESC",
            (month + "-%",),
        )
    else:
        rows, _ = run_query("SELECT * FROM transactions ORDER BY date DESC")
    return [to_dict(row) for row in rows]


@app.get("/")
def home():
    return {"message": "Personal Finance Tracker API is running!"}


@app.post("/transactions", status_code=201)
def add_transaction(data: TransactionInput):
    new_id = str(uuid4())
    run_query(
        "INSERT INTO transactions VALUES (?, ?, ?, ?, ?, ?)",
        (new_id, *to_values(data)),
    )
    return {"id": new_id, **data.model_dump()}


@app.get("/transactions")
def get_transactions(month: Optional[str] = Query(None, pattern=MONTH_PATTERN)):
    return find_rows(month)


@app.put("/transactions/{transaction_id}")
def update_transaction(transaction_id: str, data: TransactionInput):
    _, changed = run_query(
        "UPDATE transactions SET amount=?, type=?, category=?, "
        "description=?, date=? WHERE id=?",
        (*to_values(data), transaction_id),
    )
    if changed == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"id": transaction_id, **data.model_dump()}


@app.delete("/transactions/{transaction_id}")
def delete_transaction(transaction_id: str):
    _, changed = run_query(
        "DELETE FROM transactions WHERE id=?", (transaction_id,)
    )
    if changed == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"message": "Transaction deleted successfully"}


@app.get("/summary")
def get_summary(month: Optional[str] = Query(None, pattern=MONTH_PATTERN)):
    """With a month, balance is that month's net only. Without one, it covers all transactions."""
    total_income = Decimal("0")
    total_expense = Decimal("0")
    expense_by_category = {}

    for item in find_rows(month):
        if item["type"] == "income":
            total_income += item["amount"]
        else:
            total_expense += item["amount"]
            name = item["category"]
            expense_by_category[name] = (
                expense_by_category.get(name, Decimal("0")) + item["amount"]
            )

    return {
        "total_income": total_income,
        "total_expense": total_expense,
        "balance": total_income - total_expense,
        "expense_by_category": expense_by_category,
    }
