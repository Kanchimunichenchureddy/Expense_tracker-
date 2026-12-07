from datetime import datetime
from decimal import Decimal
from enum import Enum
from pydantic import BaseModel, ConfigDict, Field


class AccountType(str, Enum):
    bank = "bank"
    cash = "cash"
    wallet = "wallet"
    other = "other"


class AccountCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    account_type: AccountType
    opening_balance: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"), max_digits=14, decimal_places=2)
    currency: str = Field(default="INR", min_length=3, max_length=3)


class AccountUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    account_type: AccountType | None = None
    currency: str | None = Field(default=None, min_length=3, max_length=3)


class AccountResponse(BaseModel):
    id: int
    user_id: int
    name: str
    account_type: AccountType
    opening_balance: Decimal
    current_balance: Decimal
    currency: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


AccountDetailResponse = AccountResponse
