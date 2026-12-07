from datetime import datetime
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.account import Account
from app.models.category import Category
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.transaction import (
    TransactionCreate,
    TransactionResponse,
    TransactionType,
    TransactionUpdate,
)

router = APIRouter(
    prefix="/transactions",
    tags=["Transactions"],
)


def _get_verified_account(account_id: int, user_id: int, db: Session) -> Account:
    account = db.scalar(
        select(Account).where(Account.id == account_id, Account.user_id == user_id)
    )
    if not account:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Account with id {account_id} not found",
        )
    return account


def _get_verified_category(category_id: int, user_id: int, db: Session) -> Category:
    category = db.scalar(
        select(Category).where(Category.id == category_id, Category.user_id == user_id)
    )
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Category with id {category_id} not found",
        )
    return category
    
def _apply_balance_effect(account: Account, amount: Decimal, transaction_type: str, revert: bool = False) -> None:
    if transaction_type == "income":
        if revert:
            account.current_balance -= amount
        else:
            account.current_balance += amount
    elif transaction_type == "expense":
        if revert:
            account.current_balance += amount
        else:
            account.current_balance -= amount

def _build_response(transaction: Transaction) -> TransactionResponse:
    res = TransactionResponse.model_validate(transaction)
    res.account_name = transaction.account.name if transaction.account else None
    res.category_name = transaction.category.name if transaction.category else None
    return res


@router.post("", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_transaction(
    data: TransactionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. Verify account and category ownership
    account = _get_verified_account(data.account_id, current_user.id, db)
    category = _get_verified_category(data.category_id, current_user.id, db)

    # 2. Check type compatibility (e.g. Expense transaction cannot use an Income category)
    if category.category_type != data.transaction_type.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Category '{category.name}' is type '{category.category_type}', but transaction is '{data.transaction_type.value}'",
        )

    # 3. Create the transaction record
    new_transaction = Transaction(
        user_id=current_user.id,
        account_id=account.id,
        category_id=category.id,
        amount=data.amount,
        transaction_type=data.transaction_type.value,
        description=data.description.strip() if data.description else None,
        transaction_date=data.transaction_date or datetime.now(),
    )
    db.add(new_transaction)

    # 4. Auto-update Account Balance
    _apply_balance_effect(account, data.amount, data.transaction_type.value, revert=False)

    db.commit()
    db.refresh(new_transaction)
    return _build_response(new_transaction)


@router.get("", response_model=list[TransactionResponse])
@router.get("/", response_model=list[TransactionResponse], include_in_schema=False)
def get_transactions(
    account_id: int | None = Query(None),
    category_id: int | None = Query(None),
    transaction_type: TransactionType | None = Query(None),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = select(Transaction).where(Transaction.user_id == current_user.id)

    if account_id is not None:
        query = query.where(Transaction.account_id == account_id)
    if category_id is not None:
        query = query.where(Transaction.category_id == category_id)
    if transaction_type is not None:
        query = query.where(Transaction.transaction_type == transaction_type.value)

    query = query.order_by(Transaction.transaction_date.desc(), Transaction.id.desc()).limit(limit).offset(offset)
    transactions = db.scalars(query).all()
    return [_build_response(t) for t in transactions]


@router.get("/{transaction_id}", response_model=TransactionResponse)
@router.get("/{transaction_id}/", response_model=TransactionResponse, include_in_schema=False)
def get_transaction(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    transaction = db.scalar(
        select(Transaction).where(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
    )
    if not transaction:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")
    return _build_response(transaction)


@router.patch("/{transaction_id}", response_model=TransactionResponse)
@router.put("/{transaction_id}", response_model=TransactionResponse, include_in_schema=False)
def update_transaction(
    transaction_id: int,
    data: TransactionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    transaction = db.scalar(
        select(Transaction).where(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
    )
    if not transaction:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")

    old_account = transaction.account
    old_amount = transaction.amount
    old_type = transaction.transaction_type

    # Determine updated targets
    target_account_id = data.account_id if data.account_id is not None else transaction.account_id
    target_category_id = data.category_id if data.category_id is not None else transaction.category_id
    target_amount = data.amount if data.amount is not None else transaction.amount
    target_type = data.transaction_type.value if data.transaction_type is not None else transaction.transaction_type

    target_account = _get_verified_account(target_account_id, current_user.id, db)
    target_category = _get_verified_category(target_category_id, current_user.id, db)

    if target_category.category_type != target_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Category '{target_category.name}' is type '{target_category.category_type}', but transaction is '{target_type}'",
        )

    # 1. Revert previous transaction impact on old account
    _apply_balance_effect(old_account, old_amount, old_type, revert=True)

    # 2. Apply new transaction impact on target account
    _apply_balance_effect(target_account, target_amount, target_type, revert=False)

    # 3. Update transaction fields
    transaction.account_id = target_account.id
    transaction.category_id = target_category.id
    transaction.amount = target_amount
    transaction.transaction_type = target_type
    if data.description is not None:
        transaction.description = data.description.strip() if data.description else None
    if data.transaction_date is not None:
        transaction.transaction_date = data.transaction_date

    db.commit()
    db.refresh(transaction)
    return _build_response(transaction)


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
@router.delete("/{transaction_id}/", status_code=status.HTTP_204_NO_CONTENT, include_in_schema=False)
def delete_transaction(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    transaction = db.scalar(
        select(Transaction).where(Transaction.id == transaction_id, Transaction.user_id == current_user.id)
    )
    if not transaction:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")

    account = transaction.account

    # Revert balance effect
    _apply_balance_effect(account, transaction.amount, transaction.transaction_type, revert=True)

    db.delete(transaction)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

