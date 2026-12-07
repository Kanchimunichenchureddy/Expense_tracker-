from datetime import datetime
from decimal import Decimal
from enum import Enum
from pydantic import BaseModel, ConfigDict, Field


class TransactionType(str, Enum):
    income = "income"
    expense = "expense"


class TransactionCreate(BaseModel):
    account_id: int
    category_id: int
    amount: Decimal = Field(gt=Decimal("0.00"), max_digits=14, decimal_places=2)
    transaction_type: TransactionType
    description: str | None = Field(default=None, max_length=255)
    transaction_date: datetime | None = None


class TransactionUpdate(BaseModel):
    account_id: int | None = None
    category_id: int | None = None
    amount: Decimal | None = Field(default=None, gt=Decimal("0.00"), max_digits=14, decimal_places=2)
    transaction_type: TransactionType | None = None
    description: str | None = Field(default=None, max_length=255)
    transaction_date: datetime | None = None


class TransactionResponse(BaseModel):
    id: int
    user_id: int
    account_id: int
    category_id: int
    amount: Decimal
    transaction_type: TransactionType
    description: str | None
    transaction_date: datetime
    created_at: datetime
    updated_at: datetime

    account_name: str | None = None
    category_name: str | None = None

    model_config = ConfigDict(from_attributes=True)

