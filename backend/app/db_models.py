"""SQLAlchemy ORM models — the actual database schema."""
from datetime import datetime, timezone

from sqlalchemy import (
    Column, DateTime, Float, ForeignKey, Integer, String, Text, Index,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from app.database import Base


class PipelineRunDB(Base):
    __tablename__ = "pipeline_runs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    started_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    finished_at = Column(DateTime(timezone=True), nullable=True)
    headlines_scraped = Column(Integer, default=0)
    headlines_new = Column(Integer, default=0)
    clusters_created = Column(Integer, default=0)
    status = Column(String(20), default="running")

    clusters = relationship("ClusterDB", back_populates="pipeline_run")


class HeadlineDB(Base):
    __tablename__ = "headlines"

    id = Column(String(12), primary_key=True)
    newspaper = Column(String(50), nullable=False, index=True)
    title = Column(Text, nullable=False)
    url = Column(Text, nullable=False, unique=True)
    published_at = Column(DateTime(timezone=True), nullable=False)
    embedding = Column(JSONB, nullable=True)
    scraped_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("ix_headlines_published", "published_at"),
    )


class ClusterDB(Base):
    __tablename__ = "clusters"

    id = Column(String(12), primary_key=True)
    topic_summary = Column(Text, default="")
    pipeline_run_id = Column(Integer, ForeignKey("pipeline_runs.id"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    pipeline_run = relationship("PipelineRunDB", back_populates="clusters")
    headlines = relationship("HeadlineDB", secondary="cluster_headlines", lazy="selectin")
    bias_analysis = relationship("BiasAnalysisDB", uselist=False, back_populates="cluster", lazy="selectin")


class ClusterHeadlineDB(Base):
    __tablename__ = "cluster_headlines"

    cluster_id = Column(String(12), ForeignKey("clusters.id", ondelete="CASCADE"), primary_key=True)
    headline_id = Column(String(12), ForeignKey("headlines.id", ondelete="CASCADE"), primary_key=True)


class BiasAnalysisDB(Base):
    __tablename__ = "bias_analyses"

    id = Column(Integer, primary_key=True, autoincrement=True)
    cluster_id = Column(String(12), ForeignKey("clusters.id", ondelete="CASCADE"), unique=True, nullable=False)
    entity_sentiment = Column(JSONB, default=dict)
    beneficiary_entity = Column(String(100), nullable=True)
    beneficiary_confidence = Column(Float, nullable=True)
    beneficiary_reasoning = Column(Text, nullable=True)
    beneficiary_sentiment_scores = Column(JSONB, nullable=True)
    coverage_gap = Column(JSONB, default=list)
    framing_diversity = Column(Float, default=0.0)
    wcl_highlights = Column(JSONB, default=dict)

    cluster = relationship("ClusterDB", back_populates="bias_analysis")
