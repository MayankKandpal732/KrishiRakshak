import json
import sqlite3
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

DATA_PATH = Path(__file__).parent / "data" / "products.json"
DB_PATH = Path("shop_orders.db")

router = APIRouter()

def _load_products() -> List[Dict[str, Any]]:
    if DATA_PATH.exists():
        with open(DATA_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return []

def _get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn

def _init_db() -> None:
    with _get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id TEXT UNIQUE NOT NULL,
                customer_name TEXT NOT NULL,
                customer_phone TEXT NOT NULL,
                customer_email TEXT DEFAULT '',
                delivery_address TEXT NOT NULL,
                city_district TEXT NOT NULL,
                state TEXT NOT NULL,
                pin_code TEXT NOT NULL,
                delivery_mode TEXT NOT NULL,
                subtotal_inr INTEGER NOT NULL,
                delivery_fee_inr INTEGER NOT NULL,
                total_inr INTEGER NOT NULL,
                status TEXT DEFAULT 'confirmed',
                items_json TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.commit()

_init_db()

# ----------------- Request Models -----------------
class OrderItemPayload(BaseModel):
    product_id: str
    variant_label: str
    quantity: int = Field(1, ge=1, le=50)

class CreateOrderPayload(BaseModel):
    customer_name: str = Field(..., min_length=2)
    customer_phone: str = Field(..., min_length=10)
    customer_email: Optional[str] = ""
    delivery_address: str = Field(..., min_length=5)
    city_district: str = Field(..., min_length=2)
    state: str = Field(..., min_length=2)
    pin_code: str = Field(..., min_length=6, max_length=6)
    delivery_mode: str = Field("Standard Delivery", description="Standard Delivery or Farm Direct Express")
    items: List[OrderItemPayload] = Field(..., min_items=1)

# ----------------- Endpoints -----------------

@router.get("/products")
def list_products(
    category: Optional[str] = None,
    audience: Optional[str] = None,
    q: Optional[str] = None,
    sort: Optional[str] = None,
) -> Dict[str, Any]:
    """List marketplace products with filters for category, audience, search, and sorting."""
    # Sanitize if called directly
    cat_val = category if isinstance(category, str) and category != "All" else None
    aud_val = audience if isinstance(audience, str) and audience != "All" else None
    q_val = q.strip().lower() if isinstance(q, str) and q.strip() else None
    sort_val = sort if isinstance(sort, str) else None

    products = _load_products()

    if cat_val:
        products = [p for p in products if p.get("category", "").lower() == cat_val.lower()]

    if aud_val:
        products = [
            p for p in products
            if p.get("audience", "").lower() == aud_val.lower()
            or p.get("audience", "").lower() == "both"
        ]

    if q_val:
        products = [
            p for p in products
            if q_val in p.get("name", "").lower()
            or q_val in p.get("short_description", "").lower()
            or q_val in p.get("category", "").lower()
            or q_val in p.get("usage_tip", "").lower()
        ]

    # Sorting
    if sort_val == "price_asc":
        products.sort(key=lambda p: p["variants"][0]["price_inr"] if p.get("variants") else 0)
    elif sort_val == "price_desc":
        products.sort(key=lambda p: p["variants"][0]["price_inr"] if p.get("variants") else 0, reverse=True)
    elif sort_val == "rating":
        products.sort(key=lambda p: p.get("rating", 0), reverse=True)

    return {
        "status": "success",
        "count": len(products),
        "products": products,
    }

@router.get("/products/{product_id}")
def get_product(product_id: str) -> Dict[str, Any]:
    """Retrieve details for a single agricultural product."""
    products = _load_products()
    for p in products:
        if p.get("id") == product_id:
            return {"status": "success", "product": p}
    raise HTTPException(status_code=404, detail=f"Product '{product_id}' not found.")

@router.post("/orders")
def create_order(payload: CreateOrderPayload) -> Dict[str, Any]:
    """Validate cart items, calculate server-side pricing, and persist order."""
    products_map = {p["id"]: p for p in _load_products()}

    validated_items = []
    subtotal = 0

    for item in payload.items:
        prod = products_map.get(item.product_id)
        if not prod:
            raise HTTPException(status_code=400, detail=f"Invalid product ID: {item.product_id}")

        # Find matching variant
        matched_variant = None
        for v in prod.get("variants", []):
            if v["label"] == item.variant_label:
                matched_variant = v
                break

        if not matched_variant:
            # Fallback to first variant if not explicitly found
            matched_variant = prod["variants"][0] if prod.get("variants") else None

        if not matched_variant:
            raise HTTPException(status_code=400, detail=f"No variant found for product {prod['name']}")

        unit_price = matched_variant["price_inr"]
        line_total = unit_price * item.quantity
        subtotal += line_total

        validated_items.append({
            "product_id": prod["id"],
            "product_name": prod["name"],
            "variant_label": matched_variant["label"],
            "unit_price_inr": unit_price,
            "quantity": item.quantity,
            "line_total_inr": line_total,
        })

    # Free delivery on orders >= ₹499
    delivery_fee = 0 if subtotal >= 499 else 49
    total = subtotal + delivery_fee

    order_uuid = f"KR-ORD-{datetime.now().strftime('%y%m')}-{uuid.uuid4().hex[:6].upper()}"

    with _get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO orders (
                order_id, customer_name, customer_phone, customer_email,
                delivery_address, city_district, state, pin_code,
                delivery_mode, subtotal_inr, delivery_fee_inr, total_inr,
                status, items_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            order_uuid,
            payload.customer_name,
            payload.customer_phone,
            payload.customer_email or "",
            payload.delivery_address,
            payload.city_district,
            payload.state,
            payload.pin_code,
            payload.delivery_mode,
            subtotal,
            delivery_fee,
            total,
            "confirmed",
            json.dumps(validated_items),
        ))
        conn.commit()

    return {
        "status": "success",
        "order_id": order_uuid,
        "summary": {
            "subtotal_inr": subtotal,
            "delivery_fee_inr": delivery_fee,
            "total_inr": total,
            "item_count": sum(i["quantity"] for i in validated_items),
            "items": validated_items,
            "delivery_mode": payload.delivery_mode,
            "delivery_address": f"{payload.delivery_address}, {payload.city_district}, {payload.state} - {payload.pin_code}",
            "payment_method": "Pay on Delivery (Cash / UPI)",
            "estimated_delivery": "3–5 Business Days",
        },
        "created_at": datetime.now().isoformat(),
    }
