import httpx
import pytest

from backend.app.services import upstream
from backend.app.settings import NASA_POWER_URL, OPEN_METEO_URL


@pytest.mark.asyncio
async def test_nasa_power_is_used_when_open_meteo_fails(monkeypatch) -> None:
    calls = []

    async def fake_get_json(_client, url, params):
        calls.append((url, params))
        if url == OPEN_METEO_URL:
            raise httpx.ConnectError("Open-Meteo unavailable")
        return {
            "properties": {
                "parameter": {
                    "T2M": {"20260101": 25.0, "20260102": 27.0, "20260701": 30.0},
                    "RH2M": {"20260101": 60.0, "20260102": 70.0, "20260701": 80.0},
                    "PRECTOTCORR": {"20260101": 1.0, "20260102": 2.0, "20260701": 3.0},
                }
            }
        }

    monkeypatch.setattr(upstream, "_get_json", fake_get_json)
    result = await upstream.fetch_climate(
        [[77.1234, 12.1234], [77.1244, 12.1234], [77.1244, 12.1244], [77.1234, 12.1234]]
    )

    assert [url for url, _ in calls] == [OPEN_METEO_URL, NASA_POWER_URL]
    assert calls[1][1]["parameters"] == "T2M,RH2M,PRECTOTCORR"
    assert calls[1][1]["community"] == "AG"
    assert result["source"] == "NASA POWER"
    assert result["temperature_c"] == pytest.approx((25 + 27 + 30) / 3)
    assert result["mean_humidity_percent"] == pytest.approx(70)
    assert result["annual_rainfall_mm"] == pytest.approx(6)
    assert result["seasonal_rainfall_mm"]["Winter"] == pytest.approx(3)
    assert result["seasonal_rainfall_mm"]["Monsoon"] == pytest.approx(3)
    assert any("Open-Meteo was unavailable" in warning for warning in result["warnings"])


@pytest.mark.asyncio
async def test_nasa_power_missing_values_are_ignored() -> None:
    values = upstream._valid_daily_values({"20260101": 22.0, "20260102": -999.0, "20260103": None})
    assert values == {"20260101": 22.0}
