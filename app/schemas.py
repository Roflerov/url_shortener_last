from pydantic import BaseModel, HttpUrl, Field
from datetime import datetime
from typing import Optional


class LinkBase(BaseModel):
    url: HttpUrl = Field(..., description="Оригинальный URL ссылки")
    title: Optional[str] = Field(None, max_length=100, description="Название ссылки (необязательно)")


class LinkCreate(LinkBase):
    pass


class LinkUpdate(BaseModel):
    title: str = Field(..., max_length=100, description="Новое название ссылки")


class LinkResponse(LinkBase):
    id: int = Field(..., description="ID ссылки в базе данных")
    short_url: str = Field(..., description="Полная короткая ссылка")
    short_code: str = Field(..., description="Короткий код (6 символов)")
    created_at: datetime = Field(..., description="Дата и время создания")
    click_count: int = Field(0, description="Количество кликов по ссылке")

    class Config:
        from_attributes = True