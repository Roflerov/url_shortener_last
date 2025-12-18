from sqlalchemy import Column, Integer, String, DateTime, func
from .database import Base
import datetime


class Link(Base):
    __tablename__ = "links"

    id = Column(Integer, primary_key=True, index=True)
    original_url = Column(String, nullable=False)
    short_code = Column(String, unique=True, nullable=False, index=True)
    title = Column(String, default="")
    created_at = Column(DateTime, default=func.now())
    click_count = Column(Integer, default=0)

    def __repr__(self):
        return f"<Link(id={self.id}, short_code={self.short_code})>"