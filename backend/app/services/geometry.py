from __future__ import annotations

from collections.abc import Sequence


def point_in_ring(point: tuple[float, float], ring: Sequence[Sequence[float]]) -> bool:
    x, y = point
    inside = False
    for index in range(len(ring) - 1):
        x1, y1 = ring[index][:2]
        x2, y2 = ring[index + 1][:2]
        if (y1 > y) != (y2 > y):
            crossing_x = (x2 - x1) * (y - y1) / (y2 - y1) + x1
            if x < crossing_x:
                inside = not inside
    return inside


def centroid(ring: Sequence[Sequence[float]]) -> tuple[float, float]:
    area_twice = 0.0
    longitude_sum = latitude_sum = 0.0
    for index in range(len(ring) - 1):
        x1, y1 = ring[index][:2]
        x2, y2 = ring[index + 1][:2]
        cross = x1 * y2 - x2 * y1
        area_twice += cross
        longitude_sum += (x1 + x2) * cross
        latitude_sum += (y1 + y2) * cross
    if abs(area_twice) < 1e-12:
        return (
            sum(point[0] for point in ring[:-1]) / (len(ring) - 1),
            sum(point[1] for point in ring[:-1]) / (len(ring) - 1),
        )
    return longitude_sum / (3 * area_twice), latitude_sum / (3 * area_twice)


def sample_points(ring: Sequence[Sequence[float]], max_points: int = 6) -> list[tuple[float, float]]:
    center = centroid(ring)
    points = [center]
    longitudes = [point[0] for point in ring[:-1]]
    latitudes = [point[1] for point in ring[:-1]]
    min_lon, max_lon = min(longitudes), max(longitudes)
    min_lat, max_lat = min(latitudes), max(latitudes)
    for rows, columns in ((3, 3), (5, 5), (7, 7)):
        for row in range(rows):
            for column in range(columns):
                point = (
                    min_lon + (column + 0.5) * (max_lon - min_lon) / columns,
                    min_lat + (row + 0.5) * (max_lat - min_lat) / rows,
                )
                if point_in_ring(point, ring) and all(
                    abs(point[0] - existing[0]) > 1e-8 or abs(point[1] - existing[1]) > 1e-8
                    for existing in points
                ):
                    points.append(point)
                if len(points) >= max_points:
                    return points
    return points
