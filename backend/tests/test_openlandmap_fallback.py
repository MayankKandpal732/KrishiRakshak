import httpx
import pytest

from backend.app.services import upstream
from backend.app.services.cache import TTLCache
from backend.app.settings import OPENLANDMAP_URL, SOILGRID_URL


def _openlandmap_record() -> dict[str, int]:
    record = {}
    for band, depth, ph, carbon, density in (
        ("b0", "0", 63, 12, 132),
        ("b10", "10", 65, 10, 135),
        ("b30", "30", 68, 8, 140),
    ):
        suffix = f"_m_250m_{band}..{depth}cm_1950..2017_v0.2.tif"
        record[f"sol_ph.h2o_usda.4c1a2a{suffix}"] = ph
        record[f"sol_organic.carbon_usda.6a1c{suffix}"] = carbon
        record[f"sol_bulkdens.fineearth_usda.4a1h{suffix}"] = density
    return record


def test_openlandmap_scaled_values_are_converted_and_depth_mapped() -> None:
    parsed = upstream._parse_openlandmap({"response": [_openlandmap_record()]})

    assert parsed["0-5cm"] == {"phh2o": 6.3, "soc": 60.0, "bdod": 1.32}
    assert parsed["5-15cm"] == {"phh2o": 6.5, "soc": 50.0, "bdod": 1.35}
    assert parsed["15-30cm"] == {"phh2o": 6.8, "soc": 40.0, "bdod": 1.4}


@pytest.mark.asyncio
async def test_openlandmap_fills_missing_soilgrids_properties(monkeypatch) -> None:
    monkeypatch.setattr(upstream, "sample_points", lambda _ring: [(77.201, 28.611)])
    monkeypatch.setattr(upstream, "soil_cache", TTLCache())
    monkeypatch.setattr(upstream, "soil_failure_cache", TTLCache())
    calls = []

    async def fake_get_json(_client, url, params):
        calls.append((url, params))
        if url == SOILGRID_URL:
            request = httpx.Request("GET", url)
            response = httpx.Response(503, request=request)
            raise httpx.HTTPStatusError("upstream unavailable", request=request, response=response)
        assert url == OPENLANDMAP_URL
        assert params["coll"] == "predicted250m"
        assert "sol_" in params["regex"]
        return {"response": [_openlandmap_record()]}

    monkeypatch.setattr(upstream, "_get_json", fake_get_json)
    result = await upstream.fetch_soil(
        [[77.2, 28.61], [77.202, 28.61], [77.202, 28.612], [77.2, 28.61]]
    )

    assert [url for url, _ in calls] == [SOILGRID_URL, OPENLANDMAP_URL]
    assert result["samples_used"] == 1
    assert result["sources"] == ["OpenLandMap"]
    first_depth = result["depths"][0]["properties"]
    assert first_depth["phh2o"]["value"] == pytest.approx(6.3)
    assert first_depth["soc"]["value"] == pytest.approx(60)
    assert first_depth["bdod"]["value"] == pytest.approx(1.32)
    assert first_depth["nitrogen"]["value"] is None
    assert any("modeled" in warning for warning in result["warnings"])
