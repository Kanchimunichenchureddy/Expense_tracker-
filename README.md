# Expense Tracker

A full-stack personal finance and expense tracking web application built with **React**, **FastAPI**, **SQLAlchemy**, and **MySQL**. It supports multi-account balance management, categorized income and expense tracking, timezone-aware financial reports, monthly category budgets with threshold alerts, and idempotent recurring expense automation.

---

## Table of Contents

1. [Core Features](#core-features)
2. [Tech Stack](#tech-stack)
3. [System Architecture Diagram](#system-architecture-diagram)
4. [User Flow Diagram](#user-flow-diagram)
5. [Authentication Sequence Diagram](#authentication-sequence-diagram)
6. [Database Schema & ER Diagram](#database-schema--er-diagram)
7. [Key Engineering Decisions](#key-engineering-decisions)
8. [Project Structure](#project-structure)
9. [API Endpoints Reference](#api-endpoints-reference)
10. [Local Setup & Running](#local-setup--running)

---

## Core Features

- **User Authentication**: Registration and login using Argon2 password hashing (`pwdlib[argon2]`) and stateless JWT Bearer tokens (`PyJWT`).
- **Account Management**: Create and manage multiple financial accounts (e.g., Bank, Cash, Wallet) with `opening_balance`, live `current_balance`, and currency tracking.
- **Category Management**: User-scoped `income` and `expense` categories with uniqueness constraints per user.
- **Transaction Ledger**: Record, filter, edit, and delete income/expense transactions with automatic, atomic account balance updates.
- **Financial Reports**: Monthly trends, category breakdowns, and income-vs-expense summaries with timezone conversion (`UTC` to user local timezone).
- **Budgets & Alerts**: Monthly spending limits per expense category computed at request time with automatic status flags (`NORMAL`, `WARNING` at 80%+, `EXCEEDED` above 100%).
- **Recurring Expenses**: Automated monthly rules (e.g., rent on the 1st) executed by a background worker with startup catch-up and database-level idempotency.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19 (`react`, `react-dom`) | Component-based single-page application (SPA) |
| **Frontend Build Tool** | Vite 8 (`vite`, `@vitejs/plugin-react`) | Fast development server and production bundler |
| **Frontend Linter** | Oxlint (`oxlint`) | Fast JavaScript/JSX linting |
| **Frontend HTTP** | Browser Fetch API | REST communication with JWT Bearer headers |
| **Backend Framework** | FastAPI (`>=0.115.0`) | High-performance async REST API with OpenAPI docs |
| **ASGI Server** | Uvicorn (`>=0.30.0`) | Production-ready ASGI server running FastAPI |
| **ORM** | SQLAlchemy (`>=2.0.0`) | Object-Relational Mapping and query builder |
| **Validation** | Pydantic (`>=2.0.0`) | Request/response schema validation and serialization |
| **Security** | PyJWT (`>=2.8.0`), `pwdlib[argon2]` | JWT token signing/verification and Argon2 password hashing |
| **Database** | MySQL + PyMySQL (`>=1.1.0`) | Relational database for persistent financial records |
| **Background Jobs** | `asyncio` background task | Periodic hourly check and startup catch-up for recurring rules |

---

## System Architecture Diagram

```mermaid
flowchart TB
    classDef client fill:#e0f2fe,stroke:#0284c7,stroke-width:2px,color:#0c4a6e
    classDef frontend fill:#eff6ff,stroke:#2563eb,stroke-width:2px,color:#1e3a8a
    classDef security fill:#fef3c7,stroke:#d97706,stroke-width:2px,color:#78350f
    classDef backend fill:#ecfdf5,stroke:#059669,stroke-width:2px,color:#064e3b
    classDef worker fill:#f3e8ff,stroke:#7c3aed,stroke-width:2px,color:#4c1d95
    classDef db fill:#eef2ff,stroke:#4f46e5,stroke-width:2px,color:#312e81

    User(["User Browser"]):::client --> UI

    subgraph FrontendTier ["1. Frontend Tier (React 19 + Vite 8)"]
        direction LR
        UI["UI Modules: Dashboard, Accounts, Budgets, Reports, Recurring"]:::frontend
        Store["localStorage: access_token"]:::security
        API["Fetch API Client (Bearer JWT)"]:::frontend
        UI <--> Store
        UI --> API
    end

    API -->|"HTTP JSON + Authorization Header"| CORS

    subgraph BackendTier ["2. Backend Tier (FastAPI + Uvicorn)"]
        direction TB
        CORS["CORS Middleware"]:::security --> Routers["API Routers (auth, accounts, categories, transactions, budgets, reports, recurring)"]:::backend
        Routers --> Auth["JWT Auth Guard (get_current_user)"]:::security
        Routers --> Schemas["Pydantic Validation"]:::backend
        Routers --> Services["Recurring Service"]:::worker
        Worker["Startup Catch-Up + Hourly Async Worker"]:::worker --> Services
        Routers --> ORM["SQLAlchemy 2.0 ORM"]:::backend
        Services --> ORM
    end

    ORM -->|"PyMySQL Pool"| DB[("3. MySQL Database")]:::db
```

---

## User Flow Diagram

```mermaid
flowchart TD
    classDef startEnd fill:#f1f5f9,stroke:#475569,stroke-width:2px,color:#0f172a
    classDef auth fill:#fef3c7,stroke:#d97706,stroke-width:2px,color:#78350f
    classDef dash fill:#dbeafe,stroke:#2563eb,stroke-width:2px,color:#1e3a8a
    classDef feature fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#14532d
    classDef logout fill:#fee2e2,stroke:#dc2626,stroke-width:2px,color:#7f1d1d

    Start(["Open App"]):::startEnd --> Check{"JWT in localStorage?"}:::auth
    Check -->|"No or Expired"| Auth["AuthScreen: Login or Register"]:::auth
    Auth -->|"POST /auth/login"| Save["Save JWT in localStorage"]:::auth
    Save --> Dash["Executive Dashboard"]:::dash
    Check -->|"Yes (GET /auth/me)"| Dash

    Dash --> Accounts["Accounts: Manage Balances"]:::feature
    Dash --> Tx["Transactions: Income & Expense Ledger"]:::feature
    Dash --> Budgets["Budgets: Monthly Limits & 80%/100% Alerts"]:::feature
    Dash --> Reports["Reports: Trends & Category Breakdown"]:::feature
    Dash --> Recurring["Recurring: Monthly Auto-Expenses"]:::feature

    Dash --> Out["Click Logout"]:::logout
    Out --> Clear["Clear access_token & Reset State"]:::logout
    Clear --> Auth
```

---

## Authentication Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant FE as React Frontend
    participant API as FastAPI Backend
    participant DB as MySQL Database

    rect rgb(239, 246, 255)
        Note over U,DB: Phase 1 - Login & Token Issuance
        U->>FE: Enter email and password
        FE->>API: POST /auth/login
        API->>DB: Fetch user by email
        DB-->>API: User record (Argon2 hash)
        API->>API: Verify password & sign HS256 JWT
        API-->>FE: 200 OK (access_token + user)
        FE->>FE: Store token in localStorage
    end

    rect rgb(236, 253, 245)
        Note over U,DB: Phase 2 - Protected API Request
        U->>FE: Open Budgets or Transactions
        FE->>API: GET /budgets (Authorization: Bearer token)
        API->>API: Decode JWT -> extract user_id
        API->>DB: Verify active user & compute SUM(expenses)
        DB-->>API: Aggregated budget status
        API-->>FE: 200 OK JSON response
    end

    rect rgb(254, 242, 242)
        Note over U,FE: Phase 3 - Client-Side Logout
        U->>FE: Click Logout button
        FE->>FE: localStorage.removeItem("access_token")
        FE->>FE: Set currentUser = null -> Render AuthScreen
    end
```

---

## Database Schema & ER Diagram

> Note: Audit columns (`created_at`, `updated_at`) are omitted from the diagram below for readability; all core tables track creation timestamps.

```mermaid
erDiagram
    users ||--o{ accounts : "owns"
    users ||--o{ categories : "defines"
    users ||--o{ transactions : "records"
    users ||--o{ budgets : "sets"
    users ||--o{ recurring_rules : "configures"

    accounts ||--o{ transactions : "holds"
    accounts ||--o{ recurring_rules : "funds"

    categories ||--o{ transactions : "classifies"
    categories ||--o{ budgets : "limits"
    categories ||--o{ recurring_rules : "tags"

    recurring_rules ||--o{ recurring_executions : "logs"
    transactions ||--o| recurring_executions : "generated_by"

    users {
        int id PK
        string name
        string email UK
        string hashed_password
        boolean is_active
    }

    accounts {
        int id PK
        int user_id FK
        string name
        string account_type
        decimal opening_balance "NUMERIC(14,2)"
        decimal current_balance "NUMERIC(14,2)"
        string currency
    }

    categories {
        int id PK
        int user_id FK
        string name
        string category_type "income | expense"
    }

    transactions {
        int id PK
        int user_id FK
        int account_id FK
        int category_id FK
        decimal amount "NUMERIC(14,2)"
        string transaction_type "income | expense"
        string description
        datetime transaction_date
    }

    budgets {
        int id PK
        int user_id FK
        int category_id FK
        string month "YYYY-MM"
        decimal amount "NUMERIC(14,2)"
    }

    recurring_rules {
        int id PK
        int user_id FK
        int account_id FK
        int category_id FK
        string name
        decimal amount "NUMERIC(14,2)"
        int day_of_month
        string frequency
        boolean is_active
    }

    recurring_executions {
        int id PK
        int rule_id FK
        int transaction_id FK
        string period "YYYY-MM"
        datetime executed_at
    }
```

### Important Database Constraints

| Table | Constraint / Rule | Purpose |
| :--- | :--- | :--- |
| `users` | `UNIQUE(email)` | Prevents duplicate account registration with the same email |
| `accounts` | `UNIQUE(user_id, name)` | Prevents duplicate account names for the same user |
| `categories` | `UNIQUE(user_id, name, category_type)` | Allows same name if types differ (income vs expense), prevents duplicates per user |
| `budgets` | `UNIQUE(user_id, category_id, month)` | One monthly budget limit per category per user |
| `recurring_executions` | `UNIQUE(rule_id, period)` | Guarantees idempotency so a recurring rule executes at most once per `YYYY-MM` period |
| `transactions` | `category_id` (`ON DELETE RESTRICT`) | Prevents deleting a category that still has historical transactions |

---

## Key Engineering Decisions

1. **Exact Monetary Precision (`NUMERIC(14, 2)`)**
   - Binary floating-point types (`float`) introduce rounding errors (e.g., `0.1 + 0.2 != 0.3`).
   - All financial columns (`opening_balance`, `current_balance`, `amount`) use SQL `NUMERIC(14, 2)` paired with Python `Decimal`.

2. **Atomic Account Balance Synchronization**
   - Creating an `income` transaction adds to `account.current_balance`; creating an `expense` subtracts from it.
   - Updating a transaction reverts the old balance effect before applying the new one.
   - Deleting a transaction reverts its balance effect, keeping `current_balance` consistent with `opening_balance` plus all transactions.

3. **Compute-at-Request-Time Budgets vs Running Totals**
   - **Chosen Approach**: Budgets compute `spent` dynamically via `SUM(transactions.amount)` using `func.coalesce(..., 0.00)` when `GET /budgets` is requested.
   - **Trade-off**: Eliminates cache/synchronization bugs when historical transactions are edited or backdated, at the cost of a lightweight SQL `SUM` aggregation on read.
   - **Alert Thresholds**: `NORMAL` (`< 80%`), `WARNING` (`>= 80%` and `<= 100%`), `EXCEEDED` (`> 100%`).

4. **Idempotent Recurring Expenses & Downtime Recovery**
   - If the server was down on the scheduled day of the month, `on_startup()` in `backend/main.py` immediately calls `process_due_recurring_rules(db)` to catch up on missed rules for the current `YYYY-MM` period.
   - `recurring_executions` enforces `UniqueConstraint("rule_id", "period")`, so running the job twice or triggering `/recurring/process-now` manually never creates duplicate transactions.

5. **Timezone-Aware Reporting**
   - Transaction timestamps are stored in UTC in MySQL.
   - Report endpoints convert timestamps to the user's requested timezone before grouping by month or date, preventing boundary bugs (e.g., late-night local transactions shifting to the wrong month).

---

## Project Structure

```text
expense-tracker/
├── backend/
│   ├── main.py                      # FastAPI app, CORS, startup catch-up, background worker, router wiring
│   ├── requirements.txt             # Python dependencies
│   └── app/
│       ├── database.py              # SQLAlchemy engine, SessionLocal, get_db dependency
│       ├── core/
│       │   └── security.py          # Password hashing (Argon2) and JWT encode/decode
│       ├── dependencies/
│       │   └── auth.py              # HTTPBearer & get_current_user dependency
│       ├── models/                  # SQLAlchemy ORM models (user, account, category, transaction, budget, recurring)
│       ├── schemas/                 # Pydantic request/response schemas
│       ├── routers/                 # FastAPI route handlers per module
│       └── services/
│           └── recurring_service.py # Idempotent recurring expense execution logic
└── frontend/
    ├── package.json                 # React 19, Vite 8, Oxlint scripts
    ├── index.html                   # SPA entry HTML
    └── src/
        ├── App.jsx                  # Root auth check, navigation tabs, logout handler
        ├── api/                     # Fetch wrappers (auth, accounts, categories, transactions, reports, budgets, recurring)
        └── components/              # Feature UI modules (auth, dashboard, accounts, categories, reports, budgets, recurring)
```

---

## API Endpoints Reference

| Module | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Health** | `GET` | `/` | API welcome check |
| **Health** | `GET` | `/health/database` | Verifies MySQL database connectivity (`SELECT 1`) |
| **Auth** | `POST` | `/auth/register` | Register a new user |
| **Auth** | `POST` | `/auth/login` | Authenticate user and return JWT access token |
| **Auth** | `GET` | `/auth/me` | Return currently authenticated user profile |
| **Accounts** | `GET` / `POST` | `/accounts` | List user accounts or create a new account |
| **Accounts** | `GET` / `PATCH` / `DELETE` | `/accounts/{account_id}` | Retrieve, update, or delete an account |
| **Categories** | `GET` / `POST` | `/categories` | List user categories or create a new category |
| **Categories** | `GET` / `PUT` / `PATCH` / `DELETE` | `/categories/{category_id}` | Retrieve, update, or delete a category |
| **Transactions** | `GET` / `POST` | `/transactions` | List/filter transactions or create a transaction |
| **Transactions** | `GET` / `PATCH` / `DELETE` | `/transactions/{transaction_id}` | Retrieve, update, or delete a transaction |
| **Reports** | `GET` | `/reports/monthly` | Monthly income vs expense breakdown |
| **Reports** | `GET` | `/reports/by-category` | Spending/income grouped by category |
| **Reports** | `GET` | `/reports/summary` | Overall income, total expense, and savings rate |
| **Budgets** | `GET` / `POST` | `/budgets` | List budgets with live spent/alert status or create a budget |
| **Budgets** | `PATCH` / `DELETE` | `/budgets/{budget_id}` | Update budget limit or delete a budget |
| **Recurring** | `GET` / `POST` | `/recurring` | List recurring rules or create a new rule |
| **Recurring** | `PATCH` / `DELETE` | `/recurring/{rule_id}` | Update or delete a recurring rule |
| **Recurring** | `POST` | `/recurring/process-now` | Manually trigger due recurring rules check |

---

## Local Setup & Running

### 1. Backend Setup (FastAPI + MySQL)

1. Navigate to the backend directory and activate the virtual environment:
   ```bash
   cd backend
   source venv/bin/activate
   ```
2. Install dependencies (if not already installed):
   ```bash
   pip install -r requirements.txt
   ```
3. Configure `backend/.env` with your MySQL connection string and JWT secret:
   ```env
   DATABASE_URL=mysql+pymysql://<username>:<password>@localhost:3306/<database_name>
   SECRET_KEY=<your-secure-secret-key>
   ACCESS_TOKEN_EXPIRE_MINUTES=30
   ```
4. Start the FastAPI server:
   ```bash
   uvicorn main:app --reload
   ```
   The API will be available at `http://localhost:8000` and interactive Swagger docs at `http://localhost:8000/docs`.

### 2. Frontend Setup (React + Vite)

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   The web application will be available at `http://localhost:5173`.
# Expense_tracker-
