"""Data access layer — all reads and writes go through PostgreSQL."""
import logging
from datetime import datetime, timezone, timedelta

import numpy as np
from sqlalchemy import select, func, desc
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session
from app.db_models import (
    PipelineRunDB, HeadlineDB, ClusterDB, ClusterHeadlineDB, BiasAnalysisDB,
)
from app.models import (
    Headline,
    NewsCluster,
    BiasAnalysis,
    PoliticalBeneficiary,
    NewsClusterPublic,
    HeadlinePublic,
    NewspaperStats,
    BiasMapPoint,
    PartyMediaMatrix,
    NEWSPAPER_FEEDS,
    PARTY_CANONICAL,
)

logger = logging.getLogger(__name__)

PARTY_POSITIONS: dict[str, float] = {
    "Podemos": -0.9, "Sumar": -0.7, "ERC": -0.6, "Bildu": -0.65,
    "BNG": -0.55, "PSOE": -0.3, "Gobierno": -0.15, "PNV": 0.1,
    "Ciudadanos": 0.3, "PP": 0.5, "Vox": 0.9, "Coalición Canaria": 0.2,
}
ALL_NEWSPAPERS = set(NEWSPAPER_FEEDS.keys())

# Parties to include in party × media heatmap (spectrum-ordered set + common extras)
MATRIX_PARTY_KEYS: frozenset[str] = frozenset(PARTY_POSITIONS.keys()) | frozenset({"Junts"})


# ──────────────────── Pipeline run lifecycle ────────────────────

async def create_pipeline_run() -> int:
    async with async_session() as s:
        run = PipelineRunDB(status="running")
        s.add(run)
        await s.commit()
        await s.refresh(run)
        logger.info("Pipeline run #%d started", run.id)
        return run.id


async def finish_pipeline_run(run_id: int, *, headlines_scraped: int, headlines_new: int, clusters_created: int, status: str = "completed"):
    async with async_session() as s:
        run = await s.get(PipelineRunDB, run_id)
        if run:
            run.finished_at = datetime.now(timezone.utc)
            run.headlines_scraped = headlines_scraped
            run.headlines_new = headlines_new
            run.clusters_created = clusters_created
            run.status = status
            await s.commit()


# ──────────────────── Headlines ────────────────────

async def upsert_headlines(headlines: list[Headline]) -> int:
    """Insert headlines, skip duplicates by URL. Returns count of newly inserted rows."""
    if not headlines:
        return 0
    async with async_session() as s:
        new_count = 0
        for h in headlines:
            stmt = pg_insert(HeadlineDB).values(
                id=h.id,
                newspaper=h.newspaper,
                title=h.title,
                url=h.url,
                published_at=h.published_at,
                embedding=h.embedding if h.embedding else None,
            ).on_conflict_do_nothing(index_elements=["url"])
            result = await s.execute(stmt)
            new_count += result.rowcount
        await s.commit()
        logger.info("Upserted headlines: %d new of %d total", new_count, len(headlines))
        return new_count


async def get_recent_headlines(hours: int = 48) -> list[Headline]:
    """Fetch headlines from the last N hours with their embeddings."""
    cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)
    async with async_session() as s:
        result = await s.execute(
            select(HeadlineDB).where(
                HeadlineDB.published_at >= cutoff,
                HeadlineDB.embedding.isnot(None),
            ).order_by(desc(HeadlineDB.published_at))
        )
        rows = result.scalars().all()

    return [
        Headline(
            id=r.id,
            newspaper=r.newspaper,
            title=r.title,
            url=r.url,
            published_at=r.published_at,
            embedding=r.embedding or [],
        )
        for r in rows
    ]


async def update_headline_embedding(headline_id: str, embedding: list[float]):
    async with async_session() as s:
        h = await s.get(HeadlineDB, headline_id)
        if h:
            h.embedding = embedding
            await s.commit()


async def bulk_update_embeddings(id_embedding_pairs: list[tuple[str, list[float]]]):
    """Batch-update embeddings for headlines that don't have them yet."""
    if not id_embedding_pairs:
        return
    async with async_session() as s:
        for hid, emb in id_embedding_pairs:
            h = await s.get(HeadlineDB, hid)
            if h and not h.embedding:
                h.embedding = emb
        await s.commit()
    logger.info("Updated embeddings for %d headlines", len(id_embedding_pairs))


# ──────────────────── Clusters ────────────────────

async def save_cluster(cluster: NewsCluster, pipeline_run_id: int):
    """Persist a single cluster with its bias analysis to PostgreSQL."""
    ba = cluster.bias_analysis
    bene = ba.political_beneficiary

    async with async_session() as s:
        db_cluster = ClusterDB(
            id=cluster.id,
            topic_summary=cluster.topic_summary,
            pipeline_run_id=pipeline_run_id,
            created_at=cluster.created_at,
        )
        s.add(db_cluster)

        for h in cluster.headlines:
            s.add(ClusterHeadlineDB(cluster_id=cluster.id, headline_id=h.id))

        db_bias = BiasAnalysisDB(
            cluster_id=cluster.id,
            entity_sentiment=ba.entity_sentiment,
            beneficiary_entity=bene.entity if bene else None,
            beneficiary_confidence=bene.confidence if bene else None,
            beneficiary_reasoning=bene.reasoning if bene else None,
            beneficiary_sentiment_scores=bene.sentiment_scores if bene else None,
            coverage_gap=ba.coverage_gap,
            framing_diversity=ba.framing_diversity,
            wcl_highlights=ba.wcl_highlights,
        )
        s.add(db_bias)
        await s.commit()


# ──────────────────── Read queries (API layer) ────────────────────

async def _latest_run_id() -> int | None:
    async with async_session() as s:
        result = await s.execute(
            select(PipelineRunDB.id)
            .where(PipelineRunDB.status == "completed")
            .order_by(desc(PipelineRunDB.finished_at))
            .limit(1)
        )
        row = result.scalar_one_or_none()
        return row


def _row_to_public_cluster(c: ClusterDB) -> NewsClusterPublic:
    ba = c.bias_analysis
    bene = None
    if ba and ba.beneficiary_entity:
        bene = PoliticalBeneficiary(
            entity=ba.beneficiary_entity,
            confidence=ba.beneficiary_confidence or 0,
            reasoning=ba.beneficiary_reasoning or "",
            sentiment_scores=ba.beneficiary_sentiment_scores or {},
        )

    return NewsClusterPublic(
        id=c.id,
        topic_summary=c.topic_summary or "",
        headlines=[
            HeadlinePublic(
                id=h.id, newspaper=h.newspaper, title=h.title,
                url=h.url, published_at=h.published_at,
            )
            for h in (c.headlines or [])
        ],
        bias_analysis=BiasAnalysis(
            entity_sentiment=ba.entity_sentiment if ba else {},
            political_beneficiary=bene,
            coverage_gap=ba.coverage_gap if ba else [],
            framing_diversity=ba.framing_diversity if ba else 0,
            wcl_highlights=ba.wcl_highlights if ba else {},
        ),
        created_at=c.created_at,
    )


async def get_clusters_public() -> list[NewsClusterPublic]:
    run_id = await _latest_run_id()
    if run_id is None:
        return []

    async with async_session() as s:
        result = await s.execute(
            select(ClusterDB)
            .where(ClusterDB.pipeline_run_id == run_id)
            .order_by(desc(ClusterDB.created_at))
        )
        rows = result.scalars().unique().all()

    return [_row_to_public_cluster(c) for c in rows]


async def get_cluster_public(cluster_id: str) -> NewsClusterPublic | None:
    async with async_session() as s:
        result = await s.execute(select(ClusterDB).where(ClusterDB.id == cluster_id))
        c = result.scalar_one_or_none()
        if not c:
            return None
        return _row_to_public_cluster(c)


async def get_newspaper_stats() -> list[NewspaperStats]:
    run_id = await _latest_run_id()
    if run_id is None:
        return [NewspaperStats(newspaper=n) for n in NEWSPAPER_FEEDS]

    clusters = []
    async with async_session() as s:
        result = await s.execute(
            select(ClusterDB).where(ClusterDB.pipeline_run_id == run_id)
        )
        clusters = result.scalars().unique().all()

    return _compute_stats(clusters)


def _canonical_party(name: str) -> str:
    return PARTY_CANONICAL.get(name.strip(), name.strip()) if name else ""


async def get_party_media_matrix() -> PartyMediaMatrix:
    """Mean sentiment toward each party per newspaper, aggregated over latest run clusters."""
    newspapers = list(NEWSPAPER_FEEDS.keys())
    run_id = await _latest_run_id()
    if run_id is None:
        return PartyMediaMatrix(parties=[], newspapers=newspapers, scores=[], counts=[])

    async with async_session() as s:
        result = await s.execute(
            select(ClusterDB).where(ClusterDB.pipeline_run_id == run_id)
        )
        clusters = result.scalars().unique().all()

    from collections import defaultdict

    sums: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    counts: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))

    for c in clusters:
        ba = c.bias_analysis
        if not ba or not ba.entity_sentiment:
            continue
        for newspaper, party_scores in ba.entity_sentiment.items():
            if newspaper not in NEWSPAPER_FEEDS:
                continue
            for party_raw, score in party_scores.items():
                party = _canonical_party(party_raw)
                if not party or party not in MATRIX_PARTY_KEYS:
                    continue
                sums[newspaper][party] += float(score)
                counts[newspaper][party] += 1

    known_order = sorted(PARTY_POSITIONS.keys(), key=lambda p: PARTY_POSITIONS[p])
    seen: set[str] = set()
    for n in newspapers:
        seen.update(counts[n].keys())
    parties = [p for p in known_order if p in seen]
    parties.extend(sorted(seen - set(parties)))

    if not parties:
        return PartyMediaMatrix(parties=[], newspapers=newspapers, scores=[], counts=[])

    score_rows: list[list[float | None]] = []
    count_rows: list[list[int | None]] = []
    for party in parties:
        sv: list[float | None] = []
        cv: list[int | None] = []
        for np_name in newspapers:
            cnt = counts[np_name].get(party, 0)
            if cnt == 0:
                sv.append(None)
                cv.append(None)
            else:
                sv.append(round(sums[np_name][party] / cnt, 4))
                cv.append(cnt)
        score_rows.append(sv)
        count_rows.append(cv)

    return PartyMediaMatrix(
        parties=parties,
        newspapers=newspapers,
        scores=score_rows,
        counts=count_rows,
    )


async def get_bias_map() -> list[BiasMapPoint]:
    run_id = await _latest_run_id()
    if run_id is None:
        return []

    async with async_session() as s:
        result = await s.execute(
            select(ClusterDB).where(ClusterDB.pipeline_run_id == run_id)
        )
        clusters = result.scalars().unique().all()

    stats_map = {s.newspaper: s for s in _compute_stats(clusters)}
    points: list[BiasMapPoint] = []

    for name, st in stats_map.items():
        ideo = _compute_ideological_position(name, clusters)
        bias_intensity = min(abs(st.avg_sentiment) + (1 - st.avg_framing_diversity) * 0.3, 1.0)
        points.append(BiasMapPoint(
            newspaper=name,
            x=round(ideo, 4),
            y=round(bias_intensity, 4),
            size=max(st.total_headlines, 1),
            most_benefited_party=st.most_benefited_party,
            avg_wcl_score=round(1.0 - st.avg_framing_diversity, 4),
            coverage_gap_pct=st.coverage_gap_pct,
        ))
    return points


async def get_last_update() -> datetime | None:
    async with async_session() as s:
        result = await s.execute(
            select(PipelineRunDB.finished_at)
            .where(PipelineRunDB.status == "completed")
            .order_by(desc(PipelineRunDB.finished_at))
            .limit(1)
        )
        return result.scalar_one_or_none()


async def get_pipeline_runs_count() -> int:
    async with async_session() as s:
        result = await s.execute(
            select(func.count()).select_from(PipelineRunDB).where(PipelineRunDB.status == "completed")
        )
        return result.scalar_one()


# ──────────────────── Computation helpers ────────────────────

def _compute_stats(clusters: list[ClusterDB]) -> list[NewspaperStats]:
    from collections import defaultdict

    stats: dict[str, NewspaperStats] = {n: NewspaperStats(newspaper=n) for n in NEWSPAPER_FEEDS}
    headline_counts: dict[str, int] = defaultdict(int)
    sentiment_sums: dict[str, list[float]] = defaultdict(list)
    benefited: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    framing: dict[str, list[float]] = defaultdict(list)
    gap_counts: dict[str, int] = defaultdict(int)
    total = len(clusters) or 1

    for c in clusters:
        covering = {h.newspaper for h in c.headlines}
        for h in c.headlines:
            headline_counts[h.newspaper] += 1

        for n in NEWSPAPER_FEEDS:
            if n not in covering:
                gap_counts[n] += 1

        ba = c.bias_analysis
        if ba:
            es = ba.entity_sentiment or {}
            for newspaper, party_scores in es.items():
                for _, score in party_scores.items():
                    sentiment_sums[newspaper].append(score)

            if ba.beneficiary_entity:
                for newspaper in covering:
                    benefited[newspaper][ba.beneficiary_entity] += 1

            for newspaper in covering:
                framing[newspaper].append(ba.framing_diversity or 0)

    for name in NEWSPAPER_FEEDS:
        s = stats[name]
        s.total_headlines = headline_counts.get(name, 0)
        sents = sentiment_sums.get(name, [])
        s.avg_sentiment = round(sum(sents) / len(sents), 4) if sents else 0.0
        bc = benefited.get(name, {})
        s.most_benefited_party = max(bc, key=bc.get, default="") if bc else ""
        fs = framing.get(name, [])
        s.avg_framing_diversity = round(sum(fs) / len(fs), 4) if fs else 0.0
        s.coverage_gap_pct = round(gap_counts.get(name, 0) / total, 4)

    return list(stats.values())


def _compute_ideological_position(newspaper: str, clusters: list[ClusterDB]) -> float:
    total_weight = 0.0
    weighted_sum = 0.0
    for c in clusters:
        ba = c.bias_analysis
        if not ba or not ba.entity_sentiment:
            continue
        sentiments = ba.entity_sentiment.get(newspaper, {})
        for party, score in sentiments.items():
            pos = PARTY_POSITIONS.get(party)
            if pos is not None:
                weighted_sum += score * pos
                total_weight += abs(score)
    if total_weight == 0:
        return 0.0
    return weighted_sum / total_weight
