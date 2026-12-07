import asyncio
import os
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine, get_db
from app.models import Account, Budget, Category, RecurringExecution, RecurringRule, Transaction, User
from app.routers import accounts, auth, budgets, categories, recurring, reports, transactions
from app.services.recurring_service import process_due_recurring_rules


Base.metadata.create_all(bind=engine)

app = FastAPI(title="Expense Tracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
JWT_SECRET = os.getenv("JWT_SECRET")
Jwt_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 60))


async def _periodic_recurring_worker():
    """Background worker that periodically checks for due recurring expenses."""
    while True:
        await asyncio.sleep(3600)  # Check every 1 hour
        try:
            with SessionLocal() as db:
                process_due_recurring_rules(db)
        except Exception:
            pass


@app.on_event("startup")
async def on_startup():
   
    try:
        with SessionLocal() as db:
            process_due_recurring_rules(db)
    except Exception as e:
        print(f"Startup catch-up check skipped: {e}")

    # 2. Launch background periodic runner
    asyncio.create_task(_periodic_recurring_worker())


@app.get("/")
def root():
    return {
        "message": "Welcome to Expense Tracker API"
    }


@app.get("/health/database")
def database_health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {
        "backend": "connected",
        "database": "connected"
    }


app.include_router(auth.router)
app.include_router(accounts.router)
app.include_router(categories.router)
app.include_router(transactions.router)
app.include_router(reports.router)
app.include_router(budgets.router)
app.include_router(recurring.router)


