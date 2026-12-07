from datetime import datetime, timezone
from decimal import Decimal
import zoneinfo
from fastapi import APIRouter, Depends, Query
from sqlalchemy import case, func, select, text
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.report import (
    CategoryReportItem,
    IncomeVsExpenseSummary,
    MonthlyReportItem,
)

router = APIRouter(
    prefix="/reports",
    tags=["Reports & Analytics"],
)


def _resolve_tz_offset(tz_name: str) -> str:
   
    if tz_name.startswith("+") or tz_name.startswith("-"):
        return tz_name

    try:
        tz = zoneinfo.ZoneInfo(tz_name)
        now = datetime.now(tz)
        offset = now.utcoffset()
        if offset is None:
            return "+00:00"

        total_seconds = int(offset.total_seconds())
        sign = "+" if total_seconds >= 0 else "-"
        total_seconds = abs(total_seconds)
        hours = total_seconds // 3600
        minutes = (total_seconds % 3600) // 60
        return f"{sign}{hours:02d}:{minutes:02d}"
    except Exception:
       
        return "+00:00"


@router.get("/monthly", response_model=list[MonthlyReportItem])
def get_monthly_report(
    tz: str = Query("Asia/Kolkata", description="User timezone, e.g. 'Asia/Kolkata' or '+05:30'"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    
    tz_offset = _resolve_tz_offset(tz)

    local_dt = func.coalesce(
        func.convert_tz(Transaction.transaction_date, "+00:00", tz_offset),
        Transaction.transaction_date,
    )
    month_col = func.date_format(local_dt, "%Y-%m").label("month")

    income_case = case(
        (Transaction.transaction_type == "income", Transaction.amount),
        else_=Decimal("0.00"),
    )
    expense_case = case(
        (Transaction.transaction_type == "expense", Transaction.amount),
        else_=Decimal("0.00"),
    )

    query = (
        select(
            month_col,
            func.coalesce(func.sum(income_case), Decimal("0.00")).label("total_income"),
            func.coalesce(func.sum(expense_case), Decimal("0.00")).label("total_expense"),
        )
        .where(Transaction.user_id == current_user.id)
        .group_by(month_col)
        .order_by(month_col.desc())
    )

    rows = db.execute(query).all()

    report = []
    for row in rows:
        income = Decimal(str(row.total_income or 0))
        expense = Decimal(str(row.total_expense or 0))
        report.append(
            MonthlyReportItem(
                month=row.month,
                total_income=income,
                total_expense=expense,
                net_savings=income - expense,
            )
        )
    return report


@router.get("/by-category", response_model=list[CategoryReportItem])
def get_category_report(
    category_type: str | None = Query(None, pattern="^(income|expense)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    
    query = (
        select(
            Category.id.label("category_id"),
            Category.name.label("category_name"),
            Category.category_type.label("category_type"),
            func.coalesce(func.sum(Transaction.amount), Decimal("0.00")).label("total_amount"),
            func.count(Transaction.id).label("transaction_count"),
        )
        .join(Transaction, Transaction.category_id == Category.id)
        .where(Transaction.user_id == current_user.id)
    )

    if category_type:
        query = query.where(Category.category_type == category_type)

    query = (
        query.group_by(Category.id, Category.name, Category.category_type)
        .order_by(func.sum(Transaction.amount).desc())
    )

    rows = db.execute(query).all()

    return [
        CategoryReportItem(
            category_id=row.category_id,
            category_name=row.category_name,
            category_type=row.category_type,
            total_amount=Decimal(str(row.total_amount or 0)),
            transaction_count=row.transaction_count,
        )
        for row in rows
    ]


@router.get("/summary", response_model=IncomeVsExpenseSummary)
def get_income_vs_expense_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
   
    income_case = case(
        (Transaction.transaction_type == "income", Transaction.amount),
        else_=Decimal("0.00"),
    )
    expense_case = case(
        (Transaction.transaction_type == "expense", Transaction.amount),
        else_=Decimal("0.00"),
    )

    query = select(
        func.coalesce(func.sum(income_case), Decimal("0.00")).label("total_income"),
        func.coalesce(func.sum(expense_case), Decimal("0.00")).label("total_expense"),
    ).where(Transaction.user_id == current_user.id)

    row = db.execute(query).one()

    total_income = Decimal(str(row.total_income or 0))
    total_expense = Decimal(str(row.total_expense or 0))
    net_balance = total_income - total_expense

    savings_rate = 0.0
    if total_income > Decimal("0.00"):
        savings_rate = round(float((net_balance / total_income) * 100), 2)

    return IncomeVsExpenseSummary(
        total_income=total_income,
        total_expense=total_expense,
        net_balance=net_balance,
        savings_rate_percent=savings_rate,
    )