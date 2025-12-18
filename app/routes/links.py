from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from .. import schemas
from ..database import get_db, generate_short_code
from ..models import Link
from ..utils import validate_url, ensure_https, get_base_url

router = APIRouter()


@router.post(
    "/create",
    response_model=schemas.LinkResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Создание короткой ссылки",
    description="""Создание новой короткой ссылки.

    - **url**: оригинальный URL (обязательно)
    - **title**: название ссылки (опционально)

    Возвращает созданную ссылку с коротким кодом.
    """
)
async def create_short_url(
        link: schemas.LinkCreate,
        db: Session = Depends(get_db)
):
    """
    Создание короткой ссылки
    """
    # Валидация URL
    if not validate_url(str(link.url)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неверный URL"
        )

    # Генерация уникального короткого кода
    short_code = generate_short_code()

    # Проверка на уникальность
    while db.query(Link).filter(Link.short_code == short_code).first():
        short_code = generate_short_code()

    # Создание записи в БД
    db_link = Link(
        original_url=str(link.url),
        short_code=short_code,
        title=link.title or ""
    )

    db.add(db_link)
    db.commit()
    db.refresh(db_link)

    # Формирование полного короткого URL
    from fastapi import Request
    import inspect
    frame = inspect.currentframe()
    while frame:
        request = frame.f_locals.get('request')
        if request:
            break
        frame = frame.f_back

    base_url = get_base_url(request) if request else "http://localhost:8000/"

    return {
        **db_link.__dict__,
        "short_url": f"{base_url}{short_code}",
        "url": link.url,
        "title": link.title
    }


@router.get(
    "/links",
    response_model=List[schemas.LinkResponse],
    summary="Получение списка всех ссылок",
    description="""Получение истории всех созданных ссылок.

    Возвращает список ссылок с информацией о кликах в порядке от новых к старым.
    """
)
async def get_all_links(db: Session = Depends(get_db)):
    """
    Получение списка всех ссылок
    """
    links = db.query(Link).order_by(Link.created_at.desc()).all()

    result = []
    for link in links:
        result.append({
            **link.__dict__,
            "short_url": f"http://localhost:8000/{link.short_code}",
            "url": link.original_url,
            "title": link.title or "Без названия"
        })

    return result


@router.put(
    "/edit/{link_id}",
    response_model=schemas.LinkResponse,
    summary="Редактирование названия ссылки",
    description="""Изменение названия существующей ссылки.

    - **link_id**: ID ссылки для редактирования
    - **title**: новое название ссылки

    Возвращает обновлённую ссылку.
    """
)
async def edit_link(
        link_id: int,
        update_data: schemas.LinkUpdate,
        db: Session = Depends(get_db)
):
    """
    Редактирование названия ссылки
    """
    link = db.query(Link).filter(Link.id == link_id).first()

    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ссылка не найдена"
        )

    link.title = update_data.title
    db.commit()
    db.refresh(link)

    return {
        **link.__dict__,
        "short_url": f"http://localhost:8000/{link.short_code}",
        "url": link.original_url
    }


@router.delete(
    "/delete/{link_id}",
    status_code=status.HTTP_200_OK,
    summary="Удаление ссылки",
    description="""Удаление ссылки по её ID.

    - **link_id**: ID ссылки для удаления

    Возвращает сообщение об успешном удалении.
    """
)
async def delete_link(
        link_id: int,
        db: Session = Depends(get_db)
):
    """
    Удаление ссылки
    """
    link = db.query(Link).filter(Link.id == link_id).first()

    if not link:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ссылка не найдена"
        )

    db.delete(link)
    db.commit()

    return {"message": "Ссылка успешно удалена"}