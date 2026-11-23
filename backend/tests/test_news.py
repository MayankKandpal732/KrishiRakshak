from __future__ import annotations

import asyncio

from fastapi.testclient import TestClient
import pytest

from backend.app.main import app
from backend.app.services import news as news_service
from backend.app.services import translation as translation_service

client = TestClient(app)


def test_parse_feed_extracts_headline_and_rejects_external_links() -> None:
    feed_url = "https://www.thehindu.com/business/agri-business/feeder/default.rss"
    content = b"""<?xml version="1.0"?>
    <rss><channel>
      <item>
        <title>Farm policy update</title>
        <link>https://www.thehindu.com/news/farm-policy</link>
        <pubDate>Mon, 02 Nov 2026 00:19:31 +0530</pubDate>
      </item>
      <item>
        <title>Unexpected external link</title>
        <link>https://example.com/story</link>
      </item>
    </channel></rss>"""

    articles = news_service._parse_feed(content, "The Hindu", "agriculture", feed_url)

    assert articles == [
        {
            "title": "Farm policy update",
            "url": "https://www.thehindu.com/news/farm-policy",
            "source": "The Hindu",
            "category": "agriculture",
            "published_at": "2026-11-01T18:49:31+00:00",
        }
    ]


@pytest.mark.asyncio
async def test_fetch_news_returns_available_headlines_and_partial_warning(monkeypatch) -> None:
    async def fake_fetch_feed(client, source, category, url):
        if source == "The Hindu · India":
            raise RuntimeError("publisher temporarily unavailable")
        return [
            {
                "title": source,
                "url": f"{url}/story",
                "source": source,
                "category": category,
                "published_at": "2026-11-01T18:00:00+00:00",
            }
        ]

    monkeypatch.setattr(news_service, "_fetch_feed", fake_fetch_feed)

    result = await news_service.fetch_news("all", refresh=True)

    assert len(result["articles"]) == 4
    assert any("The Hindu · India" in warning for warning in result["warnings"])


def test_news_endpoint_validates_category_and_returns_feed(monkeypatch) -> None:
    async def fake_fetch_news(category, refresh):
        return {"category": category, "articles": [], "warnings": [], "fetched_at": "now"}

    monkeypatch.setattr("backend.app.routers.api.fetch_news", fake_fetch_news)

    response = client.get("/api/news?category=world&refresh=true")

    assert response.status_code == 200
    assert response.json()["category"] == "world"
    assert client.get("/api/news?category=invalid").status_code == 422


@pytest.mark.asyncio
async def test_translate_batch_keeps_headline_boundaries(monkeypatch) -> None:
    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            translated = f"किसान समाचार{translation_service._SEPARATOR}बारिश की खबर"
            return [[[translated, "Farm news"], None]]

    class FakeClient:
        async def get(self, url, params):
            assert params["tl"] == "hi"
            assert params["q"] == f"Farm news{translation_service._SEPARATOR}Rain news"
            return FakeResponse()

    result, warning = await translation_service._translate_batch(
        FakeClient(),
        asyncio.Semaphore(1),
        "hi",
        [(0, "Farm news"), (1, "Rain news")],
    )

    assert result == [(0, "किसान समाचार"), (1, "बारिश की खबर")]
    assert warning is None


@pytest.mark.asyncio
async def test_translate_headlines_retries_failed_bulk_batches_individually(monkeypatch) -> None:
    async def fake_translate_batch(client, semaphore, language, batch):
        if len(batch) > 1:
            return [(index, title) for index, title in batch], "headline boundary lost"
        index, title = batch[0]
        return [(index, f"अनुवाद: {title}")], None

    monkeypatch.setattr(translation_service, "_translate_batch", fake_translate_batch)
    titles = ["Retry headline first 2026", "Retry headline second 2026"]

    result = await translation_service.translate_headlines(titles, "hi")

    assert result["translations"] == [f"अनुवाद: {title}" for title in titles]
    assert result["warnings"] == []


def test_translation_endpoint_validates_language_and_headlines(monkeypatch) -> None:
    async def fake_translate_headlines(titles, language):
        return {"translations": ["भारत से कृषि समाचार"], "warnings": []}

    monkeypatch.setattr("backend.app.routers.api.translate_headlines", fake_translate_headlines)

    response = client.post("/api/news/translate", json={"language": "hi", "titles": ["Farm news from India"]})

    assert response.status_code == 200
    assert response.json()["translations"] == ["भारत से कृषि समाचार"]
    assert client.post("/api/news/translate", json={"language": "xx", "titles": ["Farm news"]}).status_code == 422
    assert client.post("/api/news/translate", json={"language": "hi", "titles": [""]}).status_code == 422
