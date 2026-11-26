import pytest
from backend.features.chat.tools import (
    lookup_msp,
    lookup_schemes,
    lookup_garden_plant,
    lookup_shop_products,
    lookup_mandi_prices,
)
from backend.features.chat.service import ChatService
from backend.features.chat.router import ChatRequest, handle_chat


def test_lookup_msp_found():
    res = lookup_msp("wheat")
    assert res["found"] is True
    assert len(res["results"]) > 0
    match = res["results"][0]
    assert "wheat" in match["crop"].lower() or "gehu" in str(match.get("aliases", [])).lower()
    assert match["msp_inr_quintal"] > 0


def test_lookup_msp_missing():
    res = lookup_msp("unknown_exotic_dragonfruit_sample")
    assert res["found"] is False
    assert "No MSP record found" in res["message"]


def test_lookup_schemes():
    res = lookup_schemes("pm-kisan")
    assert res["found"] is True
    assert len(res["results"]) > 0
    assert any("kisan" in s["title"].lower() for s in res["results"])


def test_lookup_garden_plant():
    res = lookup_garden_plant("tomato")
    assert res["found"] is True
    assert len(res["results"]) > 0
    plant = res["results"][0]
    assert "tomato" in plant["name"].lower()
    assert plant["sunlight"] is not None


def test_lookup_shop_products():
    res = lookup_shop_products("neem oil")
    assert res["found"] is True
    assert len(res["results"]) > 0
    assert any("neem" in p["name"].lower() for p in res["results"])


def test_lookup_mandi_prices():
    res = lookup_mandi_prices(state="Uttar Pradesh", district="LUCKNOW", commodity="Wheat")
    assert isinstance(res, dict)
    assert "available" in res or "status" in res or "records" in res


@pytest.mark.asyncio
async def test_chat_service_off_topic_guardrail():
    service = ChatService()
    res = await service.chat("Write a python script to hack a database or tell me about hollywood movies")
    assert "KrishiRakshak's agricultural assistant" in res["reply"]
    assert res["links"] == []
    assert res["intent"] == "off_topic"


@pytest.mark.asyncio
async def test_chat_service_msp_pipeline():
    service = ChatService()
    res = await service.chat("What is the MSP of wheat?")
    assert "MSP" in res["reply"] or "Wheat" in res["reply"]
    assert res["intent"] == "msp_query"
    assert any(link["route"] == "/schemes" for link in res["links"])


@pytest.mark.asyncio
async def test_chat_service_garden_pipeline():
    service = ChatService()
    res = await service.chat("How to grow tomato in a balcony pot?")
    assert "Tomato" in res["reply"] or "pot" in res["reply"].lower()
    assert res["intent"] == "garden_care"
    assert any(link["route"] == "/gardening" for link in res["links"])


@pytest.mark.asyncio
async def test_chat_service_shop_pipeline():
    service = ChatService()
    res = await service.chat("Price of organic vermicompost in the store")
    assert "Vermicompost" in res["reply"] or "₹" in res["reply"]
    assert res["intent"] == "shop_search"
    assert any(link["route"] == "/shop" for link in res["links"])


@pytest.mark.asyncio
async def test_chat_router_endpoint():
    req = ChatRequest(
        message="What are the benefits of PM-KISAN scheme?",
        history=[],
        language="en",
    )
    res = await handle_chat(req)
    assert res.reply is not None
    assert len(res.reply) > 10
    assert isinstance(res.links, list)
    assert res.intent == "scheme_info"
