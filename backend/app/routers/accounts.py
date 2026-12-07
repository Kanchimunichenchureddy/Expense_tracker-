from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.account import Account
from app.models.user import User
from app.schemas.account import AccountCreate, AccountResponse, AccountUpdate

router = APIRouter(prefix="/accounts", tags=["Accounts"])


def get_account_for_user(account_id: int, current_user: User, db: Session) -> Account:
    account = db.scalar(
        select(Account).where(Account.id == account_id, Account.user_id == current_user.id)
    )
    if account is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    return account


@router.post("", response_model=AccountResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=AccountResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_account(
    account_data: AccountCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    account_name = account_data.name.strip()
    currency = account_data.currency.upper()

    existing_account = db.scalar(
        select(Account).where(Account.user_id == current_user.id, Account.name == account_name)
    )
    if existing_account:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Account already exists")

    new_account = Account(
        user_id=current_user.id,
        name=account_name,
        account_type=account_data.account_type.value,
        opening_balance=account_data.opening_balance,
        current_balance=account_data.opening_balance,
        currency=currency,
    )
    db.add(new_account)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Account name already exists")

    db.refresh(new_account)
    return new_account


@router.get("", response_model=list[AccountResponse])
@router.get("/", response_model=list[AccountResponse], include_in_schema=False)
def get_accounts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        select(Account)
        .where(Account.user_id == current_user.id)
        .order_by(Account.created_at.desc())
    )
    accounts = db.scalars(query).all()
    return accounts


@router.get("/{account_id}", response_model=AccountResponse)
def get_account(
    account_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_account_for_user(account_id, current_user, db)


@router.patch("/{account_id}", response_model=AccountResponse)
def update_account(
    account_id: int,
    account_data: AccountUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    account = get_account_for_user(account_id, current_user, db)

    if account_data.name is not None:
        new_name = account_data.name.strip()
        existing_account = db.scalar(
            select(Account).where(
                Account.user_id == current_user.id,
                Account.name == new_name,
                Account.id != account_id,
            )
        )
        if existing_account:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Account name already exists")
        account.name = new_name

    if account_data.account_type is not None:
        account.account_type = account_data.account_type.value

    if account_data.currency is not None:
        account.currency = account_data.currency.upper()

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Account name already exists")

    db.refresh(account)
    return account


@router.delete("/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    account_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    account = get_account_for_user(account_id, current_user, db)
    db.delete(account)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
