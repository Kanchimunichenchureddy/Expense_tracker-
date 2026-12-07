from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class RecurringRuleCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    account_id: int
    category_id: int
    amount: Decimal = Field(gt=Decimal("0.00"), max_digits=14, decimal_places=2)
    day_of_month: int = Field(ge=1, le=31, default=1)


class RecurringRuleUpdate(BaseModel):
    name: str | None = None
    account_id: int | None = None
    category_id: int | None = None
    amount: Decimal | None = Field(default=None, gt=Decimal("0.00"), max_digits=14, decimal_places=2)
    day_of_month: int | None = Field(default=None, ge=1, le=31)
    is_active: bool | None = None


class RecurringRuleResponse(BaseModel):
    id: int
    user_id: int
    account_id: int
    account_name: str | None = None
    category_id: int
    category_name: str | None = None
    name: str
    amount: Decimal
    day_of_month: int
    frequency: str
    is_active: bool
    last_executed_period: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProcessJobSummary(BaseModel):
    rules_checked: int
    transactions_created: int
    skipped_already_executed: int
    details: list[str]