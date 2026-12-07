from decimal import Decimal
from pydantic import BaseModel, ConfigDict


class MonthlyReportItem(BaseModel):
    month: str
    total_income: Decimal
    total_expense: Decimal
    net_savings: Decimal

    model_config = ConfigDict(from_attributes=True)


class CategoryReportItem(BaseModel):
    category_id: int
    category_name: str
    category_type: str
    total_amount: Decimal
    transaction_count: int

    model_config = ConfigDict(from_attributes=True)


class IncomeVsExpenseSummary(BaseModel):
    total_income: Decimal
    total_expense: Decimal
    net_balance: Decimal
    savings_rate_percent: float

    model_config = ConfigDict(from_attributes=True)
