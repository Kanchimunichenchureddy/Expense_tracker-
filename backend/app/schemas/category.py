from datetime import datetime
from enum import Enum
from pydantic import BaseModel, ConfigDict, Field


class CategoryType(str, Enum):
    income = "income"
    expense = "expense"


class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=50)
    category_type: CategoryType


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=50)
    category_type: CategoryType | None = None


class CategoryResponse(BaseModel):
    id: int
    user_id: int
    name: str
    category_type: CategoryType
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


CategoryRespone = CategoryResponse
