import sqlite3
from datetime import date, datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from .lifecycle import PlantLifecycleService
from .recommender import GardenRecommender

DB_PATH = Path("garden_records.db")

class GardenTrackerService:
    def __init__(self, db_path: Optional[Path] = None):
        self.db_path = db_path or DB_PATH
        self.recommender = GardenRecommender()
        self.lifecycle = PlantLifecycleService(self.recommender)
        self._init_db()

    def _get_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS garden_plants (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    plant_id TEXT NOT NULL,
                    nickname TEXT NOT NULL,
                    planted_date TEXT NOT NULL,
                    location_type TEXT DEFAULT 'balcony',
                    notes TEXT DEFAULT '',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS garden_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    record_id INTEGER NOT NULL,
                    activity_type TEXT NOT NULL,
                    notes TEXT DEFAULT '',
                    log_date TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (record_id) REFERENCES garden_plants(id) ON DELETE CASCADE
                )
            """)
            conn.commit()

    def add_plant(
        self,
        plant_id: str,
        nickname: Optional[str] = None,
        planted_date_str: Optional[str] = None,
        location_type: str = "balcony",
        notes: str = "",
    ) -> Dict[str, Any]:
        plant = self.recommender.get_plant_by_id(plant_id)
        if not plant:
            raise ValueError(f"Plant with id '{plant_id}' not found in knowledge base.")

        final_nickname = (nickname or "").strip() or f"{plant.get('hindi_name', plant.get('name'))} (Home Pot)"
        final_date = (planted_date_str or "").strip()[:10] or str(date.today())

        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO garden_plants (plant_id, nickname, planted_date, location_type, notes)
                VALUES (?, ?, ?, ?, ?)
            """, (plant_id, final_nickname, final_date, location_type, notes))
            conn.commit()
            record_id = cursor.lastrowid

        return self.get_plant_by_record_id(record_id)

    def get_garden_plants(self) -> List[Dict[str, Any]]:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM garden_plants ORDER BY created_at DESC")
            rows = cursor.fetchall()

        results = []
        for r in rows:
            plant_info = self.recommender.get_plant_by_id(r["plant_id"]) or {}
            lifecycle_data = self.lifecycle.get_lifecycle_guide(r["plant_id"], r["planted_date"]) or {}

            # Retrieve recent activity logs
            logs = self.get_logs_for_plant(r["id"], limit=3)

            results.append({
                "id": r["id"],
                "plant_id": r["plant_id"],
                "nickname": r["nickname"],
                "planted_date": r["planted_date"],
                "location_type": r["location_type"],
                "notes": r["notes"],
                "created_at": r["created_at"],
                "plant": plant_info,
                "lifecycle": lifecycle_data,
                "recent_logs": logs,
            })
        return results

    def get_plant_by_record_id(self, record_id: int) -> Optional[Dict[str, Any]]:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM garden_plants WHERE id = ?", (record_id,))
            r = cursor.fetchone()

        if not r:
            return None

        plant_info = self.recommender.get_plant_by_id(r["plant_id"]) or {}
        lifecycle_data = self.lifecycle.get_lifecycle_guide(r["plant_id"], r["planted_date"]) or {}
        logs = self.get_logs_for_plant(r["id"])

        return {
            "id": r["id"],
            "plant_id": r["plant_id"],
            "nickname": r["nickname"],
            "planted_date": r["planted_date"],
            "location_type": r["location_type"],
            "notes": r["notes"],
            "created_at": r["created_at"],
            "plant": plant_info,
            "lifecycle": lifecycle_data,
            "logs": logs,
        }

    def update_plant(
        self,
        record_id: int,
        nickname: Optional[str] = None,
        notes: Optional[str] = None,
        location_type: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM garden_plants WHERE id = ?", (record_id,))
            current = cursor.fetchone()
            if not current:
                return None

            new_nick = nickname if nickname is not None else current["nickname"]
            new_notes = notes if notes is not None else current["notes"]
            new_loc = location_type if location_type is not None else current["location_type"]

            cursor.execute("""
                UPDATE garden_plants
                SET nickname = ?, notes = ?, location_type = ?
                WHERE id = ?
            """, (new_nick, new_notes, new_loc, record_id))
            conn.commit()

        return self.get_plant_by_record_id(record_id)

    def delete_plant(self, record_id: int) -> bool:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM garden_logs WHERE record_id = ?", (record_id,))
            cursor.execute("DELETE FROM garden_plants WHERE id = ?", (record_id,))
            conn.commit()
            return cursor.rowcount > 0

    def log_activity(
        self,
        record_id: int,
        activity_type: str,  # watered, fertilized, pruned, harvested, note
        notes: str = "",
        log_date_str: Optional[str] = None,
    ) -> Dict[str, Any]:
        log_date = (log_date_str or "").strip()[:10] or str(date.today())
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO garden_logs (record_id, activity_type, notes, log_date)
                VALUES (?, ?, ?, ?)
            """, (record_id, activity_type, notes, log_date))
            conn.commit()
            log_id = cursor.lastrowid

            cursor.execute("SELECT * FROM garden_logs WHERE id = ?", (log_id,))
            row = cursor.fetchone()
            return dict(row)

    def get_logs_for_plant(self, record_id: int, limit: int = 15) -> List[Dict[str, Any]]:
        with self._get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT * FROM garden_logs
                WHERE record_id = ?
                ORDER BY created_at DESC
                LIMIT ?
            """, (record_id, limit))
            return [dict(r) for r in cursor.fetchall()]
