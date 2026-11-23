from __future__ import annotations

import asyncio
import hashlib
import logging
from typing import Literal

import httpx

from backend.app.services.cache import TTLCache

NewsLanguage = Literal["hi", "bn", "te", "mr", "ta", "kn", "ml", "gu", "pa"]

logger = logging.getLogger(__name__)
_cache = TTLCache(ttl_seconds=43_200)
_TRANSLATE_URL = "https://translate.googleapis.com/translate_a/single"
_SEPARATOR = " KRISHI_HEADLINE_SEPARATOR_9F31 "
_MAX_BATCH_CHARACTERS = 500
_MAX_CONCURRENT_REQUESTS = 3


def _chunks(titles: list[str]) -> list[list[tuple[int, str]]]:
    batches: list[list[tuple[int, str]]] = []
    current: list[tuple[int, str]] = []
    current_length = 0
    for index, title in enumerate(titles):
        extra_length = len(title) + (len(_SEPARATOR) if current else 0)
        if current and current_length + extra_length > _MAX_BATCH_CHARACTERS:
            batches.append(current)
            current = []
            current_length = 0
            extra_length = len(title)
        current.append((index, title))
        current_length += extra_length
    if current:
        batches.append(current)
    return batches


def _translated_text(payload: object) -> str:
    if not isinstance(payload, list) or not payload or not isinstance(payload[0], list):
        raise ValueError("Translation provider returned an unexpected response.")
    segments: list[str] = []
    for segment in payload[0]:
        if isinstance(segment, list) and segment and isinstance(segment[0], str):
            segments.append(segment[0])
    translated = "".join(segments).strip()
    if not translated:
        raise ValueError("Translation provider returned an empty translation.")
    return translated


async def _translate_batch(
    client: httpx.AsyncClient,
    semaphore: asyncio.Semaphore,
    language: NewsLanguage,
    batch: list[tuple[int, str]],
) -> tuple[list[tuple[int, str]], str | None]:
    text = _SEPARATOR.join(title for _, title in batch)
    try:
        async with semaphore:
            response = await client.get(
                _TRANSLATE_URL,
                params={"client": "gtx", "sl": "en", "tl": language, "dt": "t", "q": text},
            )
        response.raise_for_status()
        translated = _translated_text(response.json())
        translated_parts = translated.split(_SEPARATOR)
        if len(translated_parts) != len(batch):
            raise ValueError("Translation provider did not preserve headline boundaries.")
        return [
            (batch_item[0], translated_part.strip())
            for batch_item, translated_part in zip(batch, translated_parts, strict=True)
        ], None
    except (httpx.HTTPError, ValueError, TypeError) as error:
        logger.warning("Headline translation batch failed for %s: %s", language, error)
        return [(index, title) for index, title in batch], str(error)


async def translate_headlines(titles: list[str], language: NewsLanguage) -> dict[str, object]:
    digest = hashlib.sha256("\n".join(titles).encode("utf-8")).hexdigest()
    cache_key = f"news-translation:{language}:{digest}"
    cached = await _cache.get(cache_key)
    if cached is not None:
        return cached

    timeout = httpx.Timeout(12.0, connect=5.0)
    semaphore = asyncio.Semaphore(_MAX_CONCURRENT_REQUESTS)
    batches = _chunks(titles)
    async with httpx.AsyncClient(timeout=timeout) as client:
        results = await asyncio.gather(
            *(_translate_batch(client, semaphore, language, batch) for batch in batches)
        )
        failed_batches = [
            batch
            for batch, (_, warning) in zip(batches, results, strict=True)
            if warning
        ]
        final_results = [
            result for result in results if result[1] is None
        ]
        retries = [
            [(index, title)]
            for batch in failed_batches
            for index, title in batch
        ]
        if retries:
            await asyncio.sleep(0.25)
            final_results.extend(
                await asyncio.gather(
                    *(
                        _translate_batch(client, semaphore, language, batch)
                        for batch in retries
                    )
                )
            )

    translations = list(titles)
    warnings: list[str] = []
    for batch_result, warning in final_results:
        for index, translated in batch_result:
            translations[index] = translated
        if warning:
            warnings.append(
                "Some headlines could not be translated; their original wording is shown."
            )
    result: dict[str, object] = {"translations": translations, "warnings": list(dict.fromkeys(warnings))}
    await _cache.set(cache_key, result)
    return result
