from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, model_validator


class PolygonPayload(BaseModel):
    type: Literal["Polygon"]
    coordinates: list[list[list[float]]]

    @model_validator(mode="after")
    def validate_polygon(self) -> "PolygonPayload":
        if not self.coordinates or not self.coordinates[0]:
            raise ValueError("Polygon must contain an exterior ring.")
        for ring in self.coordinates:
            if len(ring) < 4 or ring[0] != ring[-1]:
                raise ValueError("Polygon rings must have at least four points and be closed.")
            for position in ring:
                if len(position) < 2:
                    raise ValueError("Coordinates must contain longitude and latitude.")
                longitude, latitude = position[:2]
                if not (-180 <= longitude <= 180 and -90 <= latitude <= 90):
                    raise ValueError("Coordinates must be valid WGS84 longitude/latitude.")
        return self

    @property
    def exterior(self) -> list[list[float]]:
        return self.coordinates[0]


class SoilTest(BaseModel):
    n: float = Field(ge=0, le=100_000)
    p: float = Field(ge=0, le=100_000)
    k: float = Field(ge=0, le=100_000)
    ph: float | None = Field(default=None, ge=0, le=14)


class RecommendationRequest(BaseModel):
    polygon: PolygonPayload
    soil_test: SoilTest | None = None


class NewsTranslationRequest(BaseModel):
    language: Literal["hi", "bn", "te", "mr", "ta", "kn", "ml", "gu", "pa"]
    titles: list[str] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def validate_titles(self) -> "NewsTranslationRequest":
        if any(not title.strip() or len(title) > 400 for title in self.titles):
            raise ValueError("Headlines must contain 1–400 characters.")
        return self
