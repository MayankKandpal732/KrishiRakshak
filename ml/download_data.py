from __future__ import annotations

import argparse
import base64
import io
import os
from pathlib import Path
from zipfile import BadZipFile, ZipFile
from urllib.request import Request, urlopen

DATA_PATH = Path(__file__).resolve().parent / "data" / "Crop_recommendation.csv"
DEFAULT_URL = "https://www.kaggle.com/api/v1/datasets/download/atharvaingle/crop-recommendation"


def download(url: str, destination: Path = DATA_PATH) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    headers = {"User-Agent": "KrishiRakshak/0.1"}
    username, key = os.environ.get("KAGGLE_USERNAME"), os.environ.get("KAGGLE_KEY")
    if username and key and "kaggle.com" in url:
        credentials = base64.b64encode(f"{username}:{key}".encode()).decode()
        headers["Authorization"] = f"Basic {credentials}"
    request = Request(url, headers=headers)
    try:
        with urlopen(request, timeout=60) as response:
            content_type = response.headers.get("Content-Type", "")
            data = response.read()
    except OSError as error:
        raise RuntimeError(
            "Dataset download failed. For Kaggle, set KAGGLE_USERNAME and KAGGLE_KEY or provide an accessible CSV URL."
        ) from error
    if data.startswith(b"PK"):
        try:
            with ZipFile(io.BytesIO(data)) as archive:
                csv_name = next((name for name in archive.namelist() if Path(name).name.lower() == "crop_recommendation.csv"), None)
                if csv_name is None:
                    raise RuntimeError("The downloaded archive does not contain Crop_recommendation.csv.")
                data = archive.read(csv_name)
        except BadZipFile as error:
            raise RuntimeError("The dataset endpoint returned an invalid ZIP archive.") from error
    header = data[:4096].lstrip(b"\xef\xbb\xbf").lower().replace(b" ", b"")
    if not data or b"n,p,k,temperature,humidity,ph,rainfall,label" not in header:
        raise RuntimeError(
            f"The response is not the expected CSV (received {content_type}). If Kaggle returned a ZIP, "
            "use an accessible direct CSV URL with --url."
        )
    destination.write_bytes(data)
    print(f"Downloaded {len(data):,} bytes to {destination}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Download the public Crop Recommendation dataset.")
    parser.add_argument("--url", default=os.environ.get("CROP_DATA_URL", DEFAULT_URL), help="Direct CSV URL.")
    args = parser.parse_args()
    download(args.url)


if __name__ == "__main__":
    main()
