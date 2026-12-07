from datetime import datetime
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.budget import Budget
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.budget import BudgetCreate, BudgetResponse, BudgetUpdate

router = APIRouter(
    prefix="/budgets",
    tags=["Budgets & Alerts"],
)


def _compute_spent(user_id: int, category_id: int, month_str: str, db: Session) -> Decimal:
    query = (
        select(func.coalesce(func.sum(Transaction.amount), Decimal("0.00")))
        .where(
            Transaction.user_id == user_id,
            Transaction.category_id == category_id,
            Transaction.transaction_type == "expense",
            func.date_format(Transaction.transaction_date, "%Y-%m") == month_str,
        )
    )
    spent = db.scalar(query)
    return Decimal(str(spent or "0.00"))


def _build_budget_response(budget: Budget, db: Session) -> BudgetResponse:
    spent = _compute_spent(budget.user_id, budget.category_id, budget.month, db)
    amount = Decimal(str(budget.amount))
    remaining = amount - spent

    percentage = 0.0
    if amount > Decimal("0.00"):
        percentage = round(float((spent / amount) * 100), 1)

    if percentage > 100.0:
        alert_level = "EXCEEDED"
    elif percentage >= 80.0:
        alert_level = "WARNING"
    else:
        alert_level = "NORMAL"

    return BudgetResponse(
        id=budget.id,
        user_id=budget.user_id,
        category_id=budget.category_id,
        category_name=budget.category.name if budget.category else "Unknown Category",
        month=budget.month,
        amount=amount,
        spent=spent,
        remaining=remaining,
        percentage=percentage,
        alert_level=alert_level,
        created_at=budget.created_at,
        updated_at=budget.updated_at,
    )


@router.post("", response_model=BudgetResponse, status_code=status.HTTP_201_CREATED)
def set_budget(
    data: BudgetCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. Verify category belongs to user
    category = db.scalar(
        select(Category).where(Category.id == data.category_id, Category.user_id == current_user.id)
    )
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")

    # 2. Check if budget already exists for this month (upsert behavior)
    existing_budget = db.scalar(
        select(Budget).where(
            Budget.user_id == current_user.id,
            Budget.category_id == data.category_id,
            Budget.month == data.month,
        )
    )

    if existing_budget:
        existing_budget.amount = data.amount
        db.commit()
        db.refresh(existing_budget)
        return _build_budget_response(existing_budget, db)

    # 3. Create new budget
    new_budget = Budget(
        user_id=current_user.id,
        category_id=data.category_id,
        month=data.month,
        amount=data.amount,
    )
    db.add(new_budget)
    db.commit()
    db.refresh(new_budget)
    return _build_budget_response(new_budget, db)


@router.get("", response_model=list[BudgetResponse])
def get_budgets(
    month: str | None = Query(None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = select(Budget).where(Budget.user_id == current_user.id)
    if month:
        query = query.where(Budget.month == month)

    query = query.order_by(Budget.month.desc(), Budget.id.desc())
    budgets = db.scalars(query).all()
    return [_build_budget_response(b, db) for b in budgets]


@router.patch("/{budget_id}", response_model=BudgetResponse)
def update_budget(
    budget_id: int,
    data: BudgetUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    budget = db.scalar(
        select(Budget).where(Budget.id == budget_id, Budget.user_id == current_user.id)
    )
    if not budget:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found")

    budget.amount = data.amount
    db.commit()
    db.refresh(budget)
    return _build_budget_response(budget, db)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(
    budget_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    budget = db.scalar(
        select(Budget).where(Budget.id == budget_id, Budget.user_id == current_user.id)
    )
    if not budget:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Budget not found")

    db.delete(budget)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)