from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class BudgetCreate(BaseModel):
    category_id: int
    month: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="Format: YYYY-MM (e.g. 2026-04)")
    amount: Decimal = Field(gt=Decimal("0.00"), max_digits=14, decimal_places=2)


class BudgetUpdate(BaseModel):
    amount: Decimal = Field(gt=Decimal("0.00"), max_digits=14, decimal_places=2)


class BudgetResponse(BaseModel):
    id: int
    user_id: int
    category_id: int
    category_name: str
    month: str
    amount: Decimal
    spent: Decimal
    remaining: Decimal
    percentage: float
    alert_level: str  
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)