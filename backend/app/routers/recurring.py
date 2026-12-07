from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.account import Account
from app.models.category import Category
from app.models.recurring import RecurringExecution, RecurringRule
from app.models.user import User
from app.schemas.recurring import (
    ProcessJobSummary,
    RecurringRuleCreate,
    RecurringRuleResponse,
    RecurringRuleUpdate,
)
from app.services.recurring_service import process_due_recurring_rules
from app.routers import accounts, auth, budgets, categories, reports, transactions

router = APIRouter(
    prefix="/recurring",
    tags=["Recurring Expenses & Background Jobs"],
)


def _build_response(rule: RecurringRule, db: Session) -> RecurringRuleResponse:
    latest_exec = db.scalar(
        select(RecurringExecution)
        .where(RecurringExecution.rule_id == rule.id)
        .order_by(RecurringExecution.id.desc())
    )
    res = RecurringRuleResponse.model_validate(rule)
    res.account_name = rule.account.name if rule.account else None
    res.category_name = rule.category.name if rule.category else None
    res.last_executed_period = latest_exec.period if latest_exec else None
    return res


@router.post("", response_model=RecurringRuleResponse, status_code=status.HTTP_201_CREATED)
def create_recurring_rule(
    data: RecurringRuleCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    account = db.scalar(
        select(Account).where(Account.id == data.account_id, Account.user_id == current_user.id)
    )
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")

    category = db.scalar(
        select(Category).where(Category.id == data.category_id, Category.user_id == current_user.id)
    )
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    rule = RecurringRule(
        user_id=current_user.id,
        account_id=data.account_id,
        category_id=data.category_id,
        name=data.name.strip(),
        amount=data.amount,
        day_of_month=data.day_of_month,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return _build_response(rule, db)


@router.get("", response_model=list[RecurringRuleResponse])
def get_recurring_rules(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rules = db.scalars(
        select(RecurringRule)
        .where(RecurringRule.user_id == current_user.id)
        .order_by(RecurringRule.id.desc())
    ).all()
    return [_build_response(r, db) for r in rules]


@router.patch("/{rule_id}", response_model=RecurringRuleResponse)
def update_recurring_rule(
    rule_id: int,
    data: RecurringRuleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rule = db.scalar(
        select(RecurringRule).where(RecurringRule.id == rule_id, RecurringRule.user_id == current_user.id)
    )
    if not rule:
        raise HTTPException(status_code=404, detail="Recurring rule not found")

    if data.name is not None:
        rule.name = data.name.strip()
    if data.amount is not None:
        rule.amount = data.amount
    if data.day_of_month is not None:
        rule.day_of_month = data.day_of_month
    if data.is_active is not None:
        rule.is_active = data.is_active

    db.commit()
    db.refresh(rule)
    return _build_response(rule, db)


@router.delete("/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recurring_rule(
    rule_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rule = db.scalar(
        select(RecurringRule).where(RecurringRule.id == rule_id, RecurringRule.user_id == current_user.id)
    )
    if not rule:
        raise HTTPException(status_code=404, detail="Recurring rule not found")

    db.delete(rule)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/process-now", response_model=ProcessJobSummary)
def run_job_now(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    On-Demand Trigger: Allows running the background catch-up engine immediately.
    """
    result = process_due_recurring_rules(db)
    return result