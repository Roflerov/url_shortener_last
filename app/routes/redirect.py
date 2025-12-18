from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Link

router = APIRouter()


@router.get(
    "/check/{short_code}",
    response_model=dict,
    summary="Проверка существования короткой ссылки",
    description="""Проверка существования короткой ссылки по её коду.

    - **short_code**: короткий код ссылки (6 символов)

    Возвращает информацию о ссылке если она существует.
    """
)
async def check_short_link(
        short_code: str,
        db: Session = Depends(get_db)
):
    """
    Проверка существования короткой ссылки
    """
    link = db.query(Link).filter(Link.short_code == short_code).first()

    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Короткая ссылка не найдена"
        )

    return {
        "id": link.id,
        "original_url": link.original_url,
        "short_code": link.short_code,
        "title": link.title,
        "click_count": link.click_count,
        "created_at": link.created_at,
        "short_url": f"http://localhost:8000/{link.short_code}",
        "message": f"Ссылка существует. Перейти: {link.original_url}"
    }


@router.get(
    "/{short_code}",
    response_class=RedirectResponse,
    status_code=status.HTTP_307_TEMPORARY_REDIRECT,
    include_in_schema=False,
    summary="Перенаправление по короткой ссылке",
    description="""Перенаправление на оригинальный URL по короткому коду.

    - **short_code**: короткий код ссылки (6 символов)

    Выполняет редирект и увеличивает счётчик кликов.
    """
)
async def redirect_to_original(
        short_code: str,
        db: Session = Depends(get_db)
):
    """
    Перенаправление по короткой ссылке
    """
    link = db.query(Link).filter(Link.short_code == short_code).first()

    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Короткая ссылка не найдена"
        )

    # Увеличиваем счетчик кликов
    link.click_count += 1
    db.commit()

    return RedirectResponse(url=link.original_url)