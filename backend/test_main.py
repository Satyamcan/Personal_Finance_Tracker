import pytest
from fastapi.testclient import TestClient

import main

client = TestClient(main.app)


@pytest.fixture(autouse=True)
def temporary_database(tmp_path, monkeypatch):
    # Every test gets its own empty database
    monkeypatch.setattr(main, "DB_FILE", tmp_path / "test.db")
    main.create_table()


def add(amount=100, kind="expense", category="Food", date="2026-12-15"):
    return client.post("/transactions", json={
        "amount": amount, "type": kind, "category": category, "date": date
    })


def test_home():
    assert client.get("/").status_code == 200


def test_add_and_list():
    response = add()
    assert response.status_code == 201
    saved = client.get("/transactions").json()
    assert len(saved) == 1
    assert saved[0]["id"] == response.json()["id"]


@pytest.mark.parametrize("bad", [
    {"amount": 0}, {"amount": -5}, {"amount": 1.234},
    {"kind": "Expense"}, {"category": "   "},
])
def test_invalid_input(bad):
    assert add(**bad).status_code == 422


def test_update():
    transaction_id = add().json()["id"]
    response = client.put(f"/transactions/{transaction_id}", json={
        "amount": 250, "type": "expense", "category": "Travel"
    })
    assert response.status_code == 200
    assert client.get("/transactions").json()[0]["amount"] == 250


def test_update_missing():
    response = client.put("/transactions/wrong-id", json={
        "amount": 1, "type": "income", "category": "Gift"
    })
    assert response.status_code == 404


def test_delete():
    transaction_id = add().json()["id"]
    assert client.delete(f"/transactions/{transaction_id}").status_code == 200
    assert client.delete(f"/transactions/{transaction_id}").status_code == 404


def test_monthly_summary():
    add(5000, "income", "Salary", "2026-12-01")
    add(400, date="2026-12-10")
    add(999, date="2026-11-10")
    summary = client.get("/summary?month=2026-12").json()
    assert summary["balance"] == 4600
    assert summary["expense_by_category"] == {"Food": 400}


def test_invalid_month():
    assert client.get("/summary?month=2026-13").status_code == 422