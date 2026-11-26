from app import (
    ForwardGeocodePayload,
    RecommendationPayload,
    ReverseGeocodePayload,
    api_forward_geocode,
    api_recommend,
    api_reverse_geocode,
    get_regions,
    health,
)
from backend.features.gardening.router import (
    AddGardenPlantPayload,
    GardenActivityLogPayload,
    GardenRecommendPayload,
    add_to_my_garden,
    delete_from_my_garden,
    get_lifecycle,
    get_my_garden,
    list_plants,
    log_garden_activity,
    recommend_plants,
)
from backend.features.shop.router import (
    CreateOrderPayload,
    OrderItemPayload,
    create_order,
    get_product,
    list_products as list_shop_products,
)
from backend.features.agri_info.router import (
    get_msp,
    get_schemes,
    get_news,
)

def test_health():
    res = health()
    assert res["status"] == "ok"
    assert res["ready"] is True
    assert res["current_season"] in ("kharif", "rabi", "zaid")

def test_regions():
    res = get_regions()
    assert res["status"] == "success"
    assert "Uttar Pradesh" in res["states"]
    assert "LUCKNOW" in res["states"]["Uttar Pradesh"]

def test_reverse_geocode():
    res = api_reverse_geocode(ReverseGeocodePayload(lat=26.85, lon=80.95))
    assert res["status"] == "success"
    assert res["data"]["state"] == "Uttar Pradesh"
    assert res["data"]["district"] == "LUCKNOW"

def test_forward_geocode():
    res = api_forward_geocode(ForwardGeocodePayload(state="Maharashtra", district="NAGPUR"))
    assert res["status"] == "success"
    assert abs(res["lat"] - 20.0) < 5.0
    assert abs(res["lon"] - 78.0) < 5.0

def test_recommend_lucknow_rabi():
    res = api_recommend(RecommendationPayload(
        state="Uttar Pradesh", district="LUCKNOW", season="rabi", irrigation="irrigated", lat=26.85, lon=80.95
    ))
    assert res["status"] == "success"
    recs = res["recommendations"]
    assert len(recs) == 5
    crops = [c["crop"] for c in recs]
    assert any(c in crops for c in ["Wheat", "Potato", "Rapeseed &Mustard", "Sugarcane"])
    for c in recs:
        assert 20.0 <= c["score"] <= 99.0
        assert c["yield_t_ha"] > 0

def test_recommend_nagpur_kharif():
    res = api_recommend(RecommendationPayload(
        state="Maharashtra", district="NAGPUR", season="kharif", irrigation="rainfed", lat=21.15, lon=79.08
    ))
    assert res["status"] == "success"
    recs = res["recommendations"]
    assert len(recs) == 5
    crops = [c["crop"] for c in recs]
    assert any(c in crops for c in ["Soyabean", "Cotton(lint)", "Arhar/Tur", "Rice", "Jowar"])
    for c in recs:
        assert 20.0 <= c["score"] <= 99.0
        assert c["yield_t_ha"] > 0

def test_gardening_plants_catalog():
    res = list_plants()
    assert res["status"] == "success"
    assert res["count"] == 45
    plants = res["plants"]
    categories = {p["category"] for p in plants}
    assert {"vegetable", "fruit", "flower", "herb"}.issubset(categories)

def test_gardening_recommendation():
    p = GardenRecommendPayload(space_type="balcony", sunlight="full_sun", category="all")
    res = recommend_plants(p)
    assert res["status"] == "success"
    recs = res["recommendations"]
    assert len(recs) > 0
    for r in recs:
        assert "plant" in r
        assert 35 <= r["suitability_score"] <= 100
        assert "reason" in r

def test_gardening_lifecycle_and_tracker():
    lc = get_lifecycle("tomato", planted_date="2026-11-01")
    assert lc["status"] == "success"
    guide = lc["guide"]
    assert guide["days_alive"] > 0
    assert len(guide["stages"]) == 4

    # Test tracker add, log, and delete
    add_res = add_to_my_garden(AddGardenPlantPayload(
        plant_id="tulsi" if "tulsi" in [p["id"] for p in list_plants()["plants"]] else "holy_basil",
        nickname="My Sacred Tulsi",
        location_type="balcony",
        notes="Planted in clay pot"
    ))
    assert add_res["status"] == "success"
    record_id = add_res["record"]["id"]

    log_res = log_garden_activity(record_id, GardenActivityLogPayload(
        activity_type="watered",
        notes="Morning watering with light mist"
    ))
    assert log_res["status"] == "success"

    my_garden = get_my_garden()
    assert my_garden["status"] == "success"
    assert any(item["id"] == record_id for item in my_garden["garden"])

    del_res = delete_from_my_garden(record_id)
    assert del_res["status"] == "success"

def test_shop_catalog():
    res = list_shop_products()
    assert res["status"] == "success"
    assert res["count"] == 14
    prods = res["products"]
    categories = {p["category"] for p in prods}
    assert {"Fertilizers & Soil", "Gardening Tools", "Farm Tools", "Seeds & Pots"}.issubset(categories)

def test_shop_order_creation():
    order_res = create_order(CreateOrderPayload(
        customer_name="Anita Sharma",
        customer_phone="9876543210",
        delivery_address="Flat 402, Green Meadows",
        city_district="Nagpur",
        state="Maharashtra",
        pin_code="440001",
        items=[
            OrderItemPayload(product_id="cocopeat-block", variant_label="1 kg (Expands to 15L)", quantity=2)
        ]
    ))
    assert order_res["status"] == "success"
    assert "KR-ORD-" in order_res["order_id"]
    summary = order_res["summary"]
    assert summary["subtotal_inr"] == 180
    assert summary["delivery_fee_inr"] == 49
    assert summary["total_inr"] == 229

def test_agri_info_msp():
    all_msp = get_msp()
    assert len(all_msp) >= 20
    crops = [m["crop"] for m in all_msp]
    assert "Wheat" in crops
    assert any("Paddy" in c for c in crops)

    # Filter Kharif
    kharif = get_msp(season="kharif")
    assert len(kharif) > 0
    assert all(k["season"] == "Kharif" for k in kharif)

    # Search
    searched = get_msp(q="Mustard")
    assert len(searched) > 0
    assert "Mustard" in searched[0]["crop"]

def test_agri_info_schemes():
    schemes = get_schemes()
    assert len(schemes) >= 8
    names = [s["name"] for s in schemes]
    assert any("PM-KISAN" in n for n in names)
    assert any("PMFBY" in n for n in names)

    # Filter category
    filtered = get_schemes(category="Crop Insurance")
    assert len(filtered) >= 1
    assert filtered[0]["category"] == "Crop Insurance"

def test_agri_info_news():
    news = get_news()
    assert len(news) >= 3
    for n in news:
        assert "title" in n and len(n["title"]) > 5
        assert "description" in n
        assert "source" in n
