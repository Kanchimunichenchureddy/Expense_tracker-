from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, Numeric, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

if TYPE_CHECKING:
    from app.models.account import Account
    from app.models.category import Category
    from app.models.transaction import Transaction
    from app.models.user import User


class RecurringRule(Base):
    __tablename__ = "recurring_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    account_id: Mapped[int] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id", ondelete="CASCADE"), nullable=False, index=True)

    name: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. "Apartment Rent", "Netflix"
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    day_of_month: Mapped[int] = mapped_column(Integer, nullable=False, default=1)  # 1 to 28/31
    frequency: Mapped[str] = mapped_column(String(20), nullable=False, default="monthly")  # "monthly"
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="recurring_rules")
    account: Mapped["Account"] = relationship("Account")
    category: Mapped["Category"] = relationship("Category")
    executions: Mapped[list["RecurringExecution"]] = relationship("RecurringExecution", back_populates="rule", cascade="all, delete-orphan")


class RecurringExecution(Base):
    __tablename__ = "recurring_executions"
    __table_args__ = (
        UniqueConstraint("rule_id", "period", name="uq_recurring_rule_period"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    rule_id: Mapped[int] = mapped_column(ForeignKey("recurring_rules.id", ondelete="CASCADE"), nullable=False, index=True)
    transaction_id: Mapped[int] = mapped_column(ForeignKey("transactions.id", ondelete="CASCADE"), nullable=False, index=True)
    period: Mapped[str] = mapped_column(String(7), nullable=False, index=True)  # Format: "YYYY-MM" (e.g. "2026-04")
    executed_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    rule: Mapped["RecurringRule"] = relationship("RecurringRule", back_populates="executions")
    transaction: Mapped["Transaction"] = relationship("Transaction")