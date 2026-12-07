from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.category import Category
from app.models.user import User
from app.schemas.category import CategoryCreate, CategoryResponse, CategoryType, CategoryUpdate

router = APIRouter(
    prefix="/categories",
    tags=["Categories"],
)


def get_category_for_user(category_id: int, current_user: User, db: Session) -> Category:
    category = db.scalar(
        select(Category).where(Category.id == category_id, Category.user_id == current_user.id)
    )
    if category is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
    return category


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_category(
    category_data: CategoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    category_name = category_data.name.strip()
    category_type = category_data.category_type.value

    existing_category = db.scalar(
        select(Category).where(
            Category.name == category_name,
            Category.user_id == current_user.id,
            Category.category_type == category_type,
        )
    )
    if existing_category:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category with this name already exists")

    new_category = Category(
        user_id=current_user.id,
        name=category_name,
        category_type=category_type,
    )
    db.add(new_category)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category with this name already exists")

    db.refresh(new_category)
    return new_category


@router.get("", response_model=list[CategoryResponse])
@router.get("/", response_model=list[CategoryResponse], include_in_schema=False)
def get_categories(
    category_type: CategoryType | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = select(Category).where(Category.user_id == current_user.id)
    if category_type is not None:
        query = query.where(Category.category_type == category_type.value)

    query = query.order_by(Category.name.asc())
    categories = db.scalars(query).all()
    return categories


@router.get("/{category_id}", response_model=CategoryResponse)
@router.get("/{category_id}/", response_model=CategoryResponse, include_in_schema=False)
def get_category(
    category_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_category_for_user(category_id, current_user, db)


def _handle_update_category(
    category_id: int,
    category_data: CategoryUpdate,
    current_user: User,
    db: Session,
) -> Category:
    category = get_category_for_user(category_id, current_user, db)

    new_name = category_data.name.strip() if category_data.name is not None else category.name
    new_category_type = (
        category_data.category_type.value if category_data.category_type is not None else category.category_type
    )

    existing_category = db.scalar(
        select(Category).where(
            Category.name == new_name,
            Category.user_id == current_user.id,
            Category.category_type == new_category_type,
            Category.id != category_id,
        )
    )
    if existing_category:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category with this name already exists")

    category.name = new_name
    category.category_type = new_category_type

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category with this name already exists")

    db.refresh(category)
    return category


@router.put("/{category_id}", response_model=CategoryResponse)
@router.put("/{category_id}/", response_model=CategoryResponse, include_in_schema=False)
def update_category_put(
    category_id: int,
    category_data: CategoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _handle_update_category(category_id, category_data, current_user, db)


@router.patch("/{category_id}", response_model=CategoryResponse)
@router.patch("/{category_id}/", response_model=CategoryResponse, include_in_schema=False)
def update_category_patch(
    category_id: int,
    category_data: CategoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _handle_update_category(category_id, category_data, current_user, db)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
@router.delete("/{category_id}/", status_code=status.HTTP_204_NO_CONTENT, include_in_schema=False)
def delete_category(
    category_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    category = get_category_for_user(category_id, current_user, db)
    db.delete(category)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
