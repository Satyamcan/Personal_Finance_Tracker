# Personal Finance Tracker

Track income and expenses with a FastAPI backend and a React web app.
An Android app is planned.

## Features
- Add and delete transactions in the web app
- Edit and filter by month through the API
- Balance, income and expense summary
- Data saved in SQLite

## Run the backend
```
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install "fastapi[standard]" pytest
fastapi dev main.py
```

## Run the web app
In a second terminal:
```
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## Run the tests
In the `backend` folder, with the virtual environment active:
```
python -m pytest
```