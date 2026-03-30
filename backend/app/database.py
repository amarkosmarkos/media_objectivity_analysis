"""Async PostgreSQL connection via SQLAlchemy 2.0."""
import os
import logging

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

logger = logging.getLogger(__name__)


def _build_url() -> str:
    """
    Railway injects DATABASE_URL as postgresql://…
    SQLAlchemy async needs postgresql+asyncpg://…
    """
    url = os.environ["DATABASE_URL"]
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    return url


engine = create_async_engine(
    _build_url(),
    echo=False,
    pool_size=5,
    max_overflow=10,
    pool_pre_ping=True,
)

async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def init_db():
    """Create all tables if they don't exist (dev convenience). Use Alembic for production migrations."""
    from app.db_models import (  # noqa: F401 — trigger model registration
        PipelineRunDB, HeadlineDB, ClusterDB, ClusterHeadlineDB, BiasAnalysisDB,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables verified/created.")


async def close_db():
    await engine.dispose()
