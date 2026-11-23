from backend.app.services.upstream import _parse_soil


def test_soilgrids_scaled_values_are_converted_to_documented_units() -> None:
    parsed = _parse_soil({
        "properties": {
            "layers": [
                {"name": "phh2o", "depths": [{"label": "0-5cm", "values": {"mean": 63}}]},
                {"name": "nitrogen", "depths": [{"label": "0-5cm", "values": {"mean": 155}}]},
                {"name": "soc", "depths": [{"label": "0-5cm", "values": {"mean": 280}}]},
                {"name": "bdod", "depths": [{"label": "0-5cm", "values": {"mean": 132}}]},
            ]
        }
    })
    assert parsed["0-5cm"] == {
        "phh2o": 6.3,
        "nitrogen": 1.55,
        "soc": 28.0,
        "bdod": 1.32,
    }
