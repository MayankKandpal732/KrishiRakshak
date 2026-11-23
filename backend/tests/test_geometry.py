from backend.app.services.geometry import centroid, point_in_ring, sample_points


RING = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]


def test_centroid_and_grid_samples_are_inside_polygon() -> None:
    center = centroid(RING)
    assert center == (1, 1)
    assert point_in_ring(center, RING)
    samples = sample_points(RING, max_points=6)
    assert 1 <= len(samples) <= 6
    assert all(point_in_ring(point, RING) for point in samples)
