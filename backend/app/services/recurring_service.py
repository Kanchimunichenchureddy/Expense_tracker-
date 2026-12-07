from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.account import Account
from app.models.recurring import RecurringExecution, RecurringRule
from app.models.transaction import Transaction


def process_due_recurring_rules(db: Session, target_date: date | None = None) -> dict:

    today = target_date or date.today()
    current_period = today.strftime("%Y-%m")
    
    rules = db.scalars(select(RecurringRule).where(RecurringRule.is_active == True)).all()

    rules_checked = len(rules)
    transactions_created = 0
    skipped_already_executed = 0
    details = []

    for rule in rules:
        if today.day < rule.day_of_month:
            details.append(f"Rule '{rule.name}' skipped: scheduled for day {rule.day_of_month}, today is day {today.day}.")
            continue
        already_executed = db.scalar(
            select(RecurringExecution).where(
                RecurringExecution.rule_id == rule.id,
                RecurringExecution.period == current_period,
            )
        )
        if already_executed:
            skipped_already_executed += 1
            details.append(f"Rule '{rule.name}' already executed for period {current_period}. Idempotent skip.")
            continue

        account = db.scalar(select(Account).where(Account.id == rule.account_id))
        if not account:
            details.append(f"Rule '{rule.name}' failed: account {rule.account_id} not found.")
            continue

        try:
            scheduled_date = datetime(today.year, today.month, rule.day_of_month)
        except ValueError:
            scheduled_date = datetime(today.year, today.month, 28)

        txn = Transaction(
            user_id=rule.user_id,
            account_id=rule.account_id,
            category_id=rule.category_id,
            amount=rule.amount,
            transaction_type="expense",
            description=f"Recurring: {rule.name}",
            transaction_date=scheduled_date,
        )
        db.add(txn)
        db.flush()  

        # 3. Deduct Account Balance
        account.current_balance -= rule.amount

        execution = RecurringExecution(
            rule_id=rule.id,
            transaction_id=txn.id,
            period=current_period,
        )
        db.add(execution)

        try:
            db.commit()
            transactions_created += 1
            details.append(f"Rule '{rule.name}' successfully executed for {current_period}. Created Txn #{txn.id}.")
        except IntegrityError:
            db.rollback()
            skipped_already_executed += 1
            details.append(f"Rule '{rule.name}' caught by unique constraint. Concurrency duplicate prevented.")

    return {
        "rules_checked": rules_checked,
        "transactions_created": transactions_created,
        "skipped_already_executed": skipped_already_executed,
        "details": details,
    }