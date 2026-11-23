import io
from zipfile import ZipFile

from ml import download_data


def test_download_extracts_kaggle_csv_and_uses_credentials(monkeypatch, tmp_path) -> None:
    csv_data = b"N,P,K,temperature,humidity,ph,rainfall,label\n1,2,3,20,50,6,400,rice\n"
    archive_buffer = io.BytesIO()
    with ZipFile(archive_buffer, "w") as archive:
        archive.writestr("Crop_recommendation.csv", csv_data)
    captured = {}

    class Response:
        headers = {"Content-Type": "application/zip"}

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def read(self):
            return archive_buffer.getvalue()

    def fake_urlopen(request, timeout):
        captured["authorization"] = request.get_header("Authorization")
        captured["timeout"] = timeout
        return Response()

    monkeypatch.setenv("KAGGLE_USERNAME", "test-user")
    monkeypatch.setenv("KAGGLE_KEY", "test-key")
    monkeypatch.setattr(download_data, "urlopen", fake_urlopen)
    destination = tmp_path / "Crop_recommendation.csv"
    download_data.download("https://www.kaggle.com/api/v1/datasets/download/example", destination)
    assert destination.read_bytes() == csv_data
    assert captured["authorization"].startswith("Basic ")
    assert captured["timeout"] == 60
