"""Extract the Natural Earth physical land polygon containing the Huangwei Yu point."""

import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

from shapely.geometry import Point, shape

ROOT = Path(__file__).resolve().parents[1]
REF = "ca96624a56bd078437bca8184e78163e5039ad19"
URL = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{REF}/geojson/ne_10m_land.geojson"
SHA256 = "1ac90796408bc6ad6911d69448485d3c4dbf2190370080368a09976e1c9f7416"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="existing copy of the pinned Natural Earth file")
    args = parser.parse_args()
    if args.input:
        data = args.input.read_bytes()
    else:
        with urlopen(URL, timeout=60) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError("Natural Earth land input checksum mismatch")
    marker = next(p for p in json.loads((ROOT / "atlas/maritime.json").read_bytes())["points"]
                  if p["en"] == "Huangwei Yu")
    point = Point(*(d + m / 60 for d, m in (marker["lon"], marker["lat"])))
    matches = []
    for feature in json.loads(data)["features"]:
        land = shape(feature["geometry"])
        for part in land.geoms if land.geom_type == "MultiPolygon" else (land,):
            if part.contains(point):
                matches.append(part)
    if len(matches) != 1 or not 0 < matches[0].area < 0.0002:
        raise ValueError("The point must match one small land polygon")
    polygon = matches[0]
    land = dict(source=dict(url=URL, sha256=SHA256, license="Natural Earth public domain"),
                name=marker["name"], crs="EPSG:4326", rings=[list(ring.coords)
                for ring in (polygon.exterior, *polygon.interiors)])
    output = json.dumps(land, ensure_ascii=False, separators=(",", ":")) + "\n"
    (ROOT / "atlas/maritime-land.json").write_bytes(output.encode("utf-8"))


if __name__ == "__main__":
    main()
