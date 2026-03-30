"""CLI entry point for the Media Bias Analyzer pipeline.

Usage:
    python -m app.cli populate          # Scrape + embed + cluster + analyze (full pipeline)
    python -m app.cli recluster         # Re-cluster + re-analyze existing headlines (no scraping)
    python -m app.cli recluster --hours 72   # Same, but use headlines from last 72h
    python -m app.cli create-tables     # Create DB tables without running pipeline
    python -m app.cli backup            # Dump the database to stdout (pipe to file)
    python -m app.cli backup -o /tmp/mediabias.sql  # Dump to a specific file
"""
import argparse
import asyncio
import logging
import sys

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("app.cli")


async def _populate():
    from app.pipeline import execute_pipeline
    from app.database import close_db

    logger.info("Starting full pipeline (scrape → analyze)…")
    try:
        await execute_pipeline()
        logger.info("Done.")
    finally:
        await close_db()


async def _recluster(hours: int):
    from app.pipeline import execute_recluster
    from app.database import close_db

    logger.info("Re-clustering headlines from last %dh (no scraping)…", hours)
    try:
        await execute_recluster(hours=hours)
        logger.info("Done.")
    finally:
        await close_db()


async def _create_tables():
    from app.database import init_db, close_db

    logger.info("Creating database tables…")
    try:
        await init_db()
        logger.info("Tables created.")
    finally:
        await close_db()


def _backup(output_file: str | None):
    import subprocess
    import os

    db_url = os.environ.get("DATABASE_URL", "")
    if "asyncpg" in db_url:
        db_url = db_url.replace("postgresql+asyncpg://", "postgresql://")
    elif not db_url:
        logger.error("DATABASE_URL not set")
        sys.exit(1)

    cmd = ["pg_dump", "--no-owner", "--no-acl", db_url]

    if output_file:
        logger.info("Dumping database to %s …", output_file)
        with open(output_file, "w", encoding="utf-8") as f:
            subprocess.run(cmd, stdout=f, check=True)
        logger.info("Backup written to %s", output_file)
    else:
        subprocess.run(cmd, check=True)


def main():
    parser = argparse.ArgumentParser(description="Media Bias Analyzer — CLI")
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("populate", help="Full pipeline: scrape → embed → cluster → analyze")

    rc = sub.add_parser("recluster", help="Re-cluster & re-analyze existing headlines (skip scraping)")
    rc.add_argument("--hours", type=int, default=48, help="Use headlines from the last N hours (default 48)")

    sub.add_parser("create-tables", help="Create database tables (idempotent)")

    bp = sub.add_parser("backup", help="pg_dump the database (requires pg_dump in PATH)")
    bp.add_argument("-o", "--output", type=str, default=None, help="Output file path (default: stdout)")

    args = parser.parse_args()

    if args.command == "populate":
        asyncio.run(_populate())
    elif args.command == "recluster":
        asyncio.run(_recluster(hours=args.hours))
    elif args.command == "create-tables":
        asyncio.run(_create_tables())
    elif args.command == "backup":
        _backup(args.output)
    else:
        parser.print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
