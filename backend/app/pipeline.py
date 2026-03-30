"""Orchestrates the full scrape → embed → cluster → analyze pipeline.

Run via CLI:
    python -m app.cli populate          # full pipeline (scrape + analyze)
    python -m app.cli recluster         # re-cluster existing headlines only
"""
import logging

from app.scraper import scrape_all_feeds
from app.embeddings import generate_embeddings
from app.clustering import cluster_headlines
from app.bias_analyzer import analyze_cluster
from app.llm_client import summarize_cluster, determine_beneficiary
from app.database import init_db
from app.store import (
    create_pipeline_run,
    finish_pipeline_run,
    upsert_headlines,
    get_recent_headlines,
    bulk_update_embeddings,
    save_cluster,
)

logger = logging.getLogger(__name__)


async def execute_pipeline():
    """Run the complete analysis pipeline end-to-end."""
    await init_db()
    run_id = await create_pipeline_run()

    headlines_scraped = 0
    headlines_new = 0
    clusters_created = 0

    try:
        # Step 1: Scrape
        logger.info("Step 1/4 — Scraping RSS feeds…")
        scraped = await scrape_all_feeds()
        headlines_scraped = len(scraped)
        if not scraped:
            logger.warning("No headlines scraped — aborting pipeline.")
            await finish_pipeline_run(run_id, headlines_scraped=0, headlines_new=0, clusters_created=0, status="empty")
            return

        # Step 2: Upsert into DB (deduplicate by URL)
        logger.info("Step 2/4 — Persisting headlines (dedup by URL)…")
        headlines_new = await upsert_headlines(scraped)
        logger.info("  %d new / %d total scraped", headlines_new, headlines_scraped)

        # Step 3: Fetch recent headlines, generate embeddings for those missing them
        logger.info("Step 3/4 — Embeddings for recent headlines…")
        recent = await get_recent_headlines(hours=48)

        without_embedding = [h for h in scraped if not h.embedding]
        if without_embedding:
            without_embedding = generate_embeddings(without_embedding)
            pairs = [(h.id, h.embedding) for h in without_embedding if h.embedding]
            await bulk_update_embeddings(pairs)

        # Re-fetch with embeddings now populated
        recent = await get_recent_headlines(hours=48)
        if len(recent) < 2:
            logger.warning("Not enough headlines with embeddings for clustering.")
            await finish_pipeline_run(run_id, headlines_scraped=headlines_scraped, headlines_new=headlines_new, clusters_created=0, status="completed")
            return

        # Step 4: Cluster + analyze
        logger.info("Step 4/4 — Clustering %d headlines and analyzing bias…", len(recent))
        clusters = cluster_headlines(recent)
        if not clusters:
            logger.warning("No clusters formed.")
            await finish_pipeline_run(run_id, headlines_scraped=headlines_scraped, headlines_new=headlines_new, clusters_created=0, status="completed")
            return

        for i, cluster in enumerate(clusters):
            logger.info("  Analyzing cluster %d/%d (%d headlines)…", i + 1, len(clusters), len(cluster.headlines))

            bias = analyze_cluster(cluster)

            try:
                cluster.topic_summary = summarize_cluster(cluster)
            except Exception as exc:
                logger.error("Summarization failed for cluster %s: %s", cluster.id, exc)
                cluster.topic_summary = cluster.headlines[0].title

            try:
                beneficiary = determine_beneficiary(cluster, bias.entity_sentiment)
                bias.political_beneficiary = beneficiary
            except Exception as exc:
                logger.error("Beneficiary analysis failed for cluster %s: %s", cluster.id, exc)

            cluster.bias_analysis = bias
            await save_cluster(cluster, pipeline_run_id=run_id)
            clusters_created += 1

        await finish_pipeline_run(run_id, headlines_scraped=headlines_scraped, headlines_new=headlines_new, clusters_created=clusters_created, status="completed")
        logger.info("Pipeline run #%d complete — %d clusters stored.", run_id, clusters_created)

    except Exception as exc:
        logger.exception("Pipeline run #%d FAILED: %s", run_id, exc)
        await finish_pipeline_run(run_id, headlines_scraped=headlines_scraped, headlines_new=headlines_new, clusters_created=clusters_created, status="failed")
        raise


async def execute_recluster(hours: int = 48):
    """Re-cluster and re-analyze existing headlines — no scraping, no new embeddings."""
    await init_db()
    run_id = await create_pipeline_run()
    clusters_created = 0

    try:
        recent = await get_recent_headlines(hours=hours)
        total = len(recent)
        logger.info("Loaded %d headlines from DB (last %dh) for re-clustering.", total, hours)

        if total < 2:
            logger.warning("Not enough headlines with embeddings for clustering.")
            await finish_pipeline_run(run_id, headlines_scraped=0, headlines_new=0, clusters_created=0, status="completed")
            return

        clusters = cluster_headlines(recent)
        if not clusters:
            logger.warning("No clusters formed.")
            await finish_pipeline_run(run_id, headlines_scraped=0, headlines_new=0, clusters_created=0, status="completed")
            return

        logger.info("Formed %d clusters — running bias analysis…", len(clusters))
        for i, cluster in enumerate(clusters):
            logger.info("  Analyzing cluster %d/%d (%d headlines)…", i + 1, len(clusters), len(cluster.headlines))

            bias = analyze_cluster(cluster)

            try:
                cluster.topic_summary = summarize_cluster(cluster)
            except Exception as exc:
                logger.error("Summarization failed for cluster %s: %s", cluster.id, exc)
                cluster.topic_summary = cluster.headlines[0].title

            try:
                beneficiary = determine_beneficiary(cluster, bias.entity_sentiment)
                bias.political_beneficiary = beneficiary
            except Exception as exc:
                logger.error("Beneficiary analysis failed for cluster %s: %s", cluster.id, exc)

            cluster.bias_analysis = bias
            await save_cluster(cluster, pipeline_run_id=run_id)
            clusters_created += 1

        await finish_pipeline_run(run_id, headlines_scraped=0, headlines_new=0, clusters_created=clusters_created, status="completed")
        logger.info("Recluster run #%d complete — %d clusters from %d headlines.", run_id, clusters_created, total)

    except Exception as exc:
        logger.exception("Recluster run #%d FAILED: %s", run_id, exc)
        await finish_pipeline_run(run_id, headlines_scraped=0, headlines_new=0, clusters_created=clusters_created, status="failed")
        raise
