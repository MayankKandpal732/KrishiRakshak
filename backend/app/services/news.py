from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Literal
from urllib.parse import urlsplit
from xml.etree import ElementTree

import httpx

from backend.app.services.cache import TTLCache

NewsCategory = Literal["all", "agriculture", "india", "business", "world"]

logger = logging.getLogger(__name__)
_cache = TTLCache(ttl_seconds=600)

_FEEDS = {
    "agriculture": (
        ("The Hindu · Agri-Business", "agriculture", "https://www.thehindu.com/business/agri-business/feeder/default.rss"),
    ),
    "india": (
        ("The Hindu · India", "india", "https://www.thehindu.com/news/national/feeder/default.rss"),
    ),
    "business": (
        ("The Hindu · Business", "business", "https://www.thehindu.com/business/feeder/default.rss"),
        ("Economic Times · Economy", "business", "https://economictimes.indiatimes.com/news/economy/agriculture/rssfeeds/1373380680.cms"),
    ),
    "world": (
        ("The Hindu · World", "world", "https://www.thehindu.com/news/international/feeder/default.rss"),
    ),
}


def _local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower()


def _child_text(element: ElementTree.Element, name: str) -> str:
    for child in element:
        if _local_name(child.tag) == name:
            return "".join(child.itertext()).strip()
    return ""


def _published_at(value: str) -> str | None:
    if not value:
        return None
    try:
        published = parsedate_to_datetime(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if published.tzinfo is None:
        published = published.replace(tzinfo=timezone.utc)
    return published.astimezone(timezone.utc).isoformat()


def _publisher_host(url: str, feed_url: str) -> bool:
    parsed_url = urlsplit(url)
    feed_host = urlsplit(feed_url).hostname
    host = parsed_url.hostname
    return (
        parsed_url.scheme == "https"
        and host is not None
        and feed_host is not None
        and (host == feed_host or host.endswith(f".{feed_host}"))
    )


def _parse_feed(
    content: bytes,
    source: str,
    category: str,
    feed_url: str,
) -> list[dict[str, str | None]]:
    root = ElementTree.fromstring(content)
    articles: list[dict[str, str | None]] = []
    for item in root.iter():
        if _local_name(item.tag) != "item":
            continue
        title = _child_text(item, "title")
        link = _child_text(item, "link")
        if not title or not link or not _publisher_host(link, feed_url):
            continue
        articles.append(
            {
                "title": title,
                "url": link,
                "source": source,
                "category": category,
                "published_at": _published_at(_child_text(item, "pubdate")),
            }
        )
    return articles[:15]


async def _fetch_feed(
    client: httpx.AsyncClient,
    source: str,
    category: str,
    feed_url: str,
) -> list[dict[str, str | None]]:
    response = await client.get(feed_url)
    response.raise_for_status()
    return _parse_feed(response.content, source, category, feed_url)


async def fetch_news(category: NewsCategory = "all", refresh: bool = False) -> dict[str, object]:
    cache_key = f"news:{category}"
    if not refresh:
        cached = await _cache.get(cache_key)
        if cached is not None:
            return cached

    feeds = tuple(feed for group in _FEEDS.values() for feed in group) if category == "all" else _FEEDS[category]
    timeout = httpx.Timeout(8.0, connect=5.0)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True, headers={"User-Agent": "KrishiRakshak/1.0 news reader"}) as client:
        results = await asyncio.gather(
            *(_fetch_feed(client, source, feed_category, url) for source, feed_category, url in feeds),
            return_exceptions=True,
        )

    articles: list[dict[str, str | None]] = []
    warnings: list[str] = []
    for (source, _, _), result in zip(feeds, results, strict=True):
        if isinstance(result, Exception):
            logger.warning("News feed unavailable for %s: %s", source, result)
            warnings.append(f"{source} could not be reached. Other available headlines are still shown.")
            continue
        articles.extend(result)

    if not articles:
        raise NewsUnavailableError("News feeds are temporarily unavailable. Please try again later.")

    unique_articles = {article["url"]: article for article in articles}
    sorted_articles = sorted(
        unique_articles.values(),
        key=lambda article: article["published_at"] or "",
        reverse=True,
    )
    result: dict[str, object] = {
        "category": category,
        "articles": sorted_articles,
        "warnings": warnings,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
    }
    await _cache.set(cache_key, result)
    return result


class NewsUnavailableError(Exception):
    pass
