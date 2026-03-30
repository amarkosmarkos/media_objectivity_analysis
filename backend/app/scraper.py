import asyncio
import logging
from datetime import datetime, timezone

import feedparser
import httpx

from app.models import Headline, NEWSPAPER_FEEDS

logger = logging.getLogger(__name__)

_HTTP_TIMEOUT = 20.0
_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36"
)


async def fetch_feed(client: httpx.AsyncClient, newspaper: str, url: str) -> list[Headline]:
    """Download and parse a single RSS feed, returning Headline objects."""
    try:
        resp = await client.get(url, follow_redirects=True)
        resp.raise_for_status()
    except httpx.HTTPError as exc:
        logger.warning("Failed to fetch %s (%s): %s", newspaper, url, exc)
        return []

    feed = feedparser.parse(resp.text)
    headlines: list[Headline] = []

    for entry in feed.entries:
        title = entry.get("title", "").strip()
        link = entry.get("link", "").strip()
        if not title or not link:
            continue

        published = _parse_date(entry)
        headlines.append(
            Headline(
                newspaper=newspaper,
                title=title,
                url=link,
                published_at=published,
            )
        )

    return headlines


async def scrape_all_feeds() -> list[Headline]:
    """Scrape every configured RSS feed concurrently, deduplicating by URL."""
    async with httpx.AsyncClient(
        timeout=_HTTP_TIMEOUT,
        headers={"User-Agent": _USER_AGENT},
    ) as client:
        tasks = []
        for name, urls in NEWSPAPER_FEEDS.items():
            for url in urls:
                tasks.append(fetch_feed(client, name, url))

        results = await asyncio.gather(*tasks, return_exceptions=True)

    seen_urls: set[str] = set()
    headlines: list[Headline] = []
    per_newspaper: dict[str, int] = {}

    for result in results:
        if isinstance(result, BaseException):
            logger.error("Scraper task error: %s", result)
            continue
        for h in result:
            if h.url not in seen_urls:
                seen_urls.add(h.url)
                headlines.append(h)
                per_newspaper[h.newspaper] = per_newspaper.get(h.newspaper, 0) + 1

    for name, count in sorted(per_newspaper.items(), key=lambda x: -x[1]):
        logger.info("  %-20s %d headlines", name, count)
    logger.info("Total headlines scraped: %d (from %d feeds)", len(headlines), len(tasks))
    return headlines


def _parse_date(entry) -> datetime:
    """Extract published date from a feed entry with fallback to now."""
    for field in ("published_parsed", "updated_parsed"):
        parsed = entry.get(field)
        if parsed:
            try:
                from time import mktime
                return datetime.fromtimestamp(mktime(parsed), tz=timezone.utc)
            except (ValueError, OverflowError):
                pass
    return datetime.now(tz=timezone.utc)
