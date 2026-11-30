"""Build the static atlas from the independently pinned public inputs."""

import argparse
import csv
import hashlib
import json
import math
import subprocess
import struct
import zlib
from tempfile import TemporaryDirectory
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import rasterio
import shapely as sh
from rasterio.io import MemoryFile
from rasterio.windows import Window
from scipy.io import netcdf_file
from shapely.geometry import LineString, Point, box, shape

from upstream.hexgrid import HexGrid

ROOT = Path(__file__).resolve().parents[1]
RADIUS = 25
MARGIN = 105
EARTH = 6371.0088
LON0 = math.radians(105)
N = (math.sin(math.radians(25)) + math.sin(math.radians(47))) / 2
C = math.cos(math.radians(25)) ** 2 + 2 * N * math.sin(math.radians(25))
RHO0 = EARTH * math.sqrt(C - 2 * N * math.sin(math.radians(35))) / N
WINDOW = box(54, 0, 154, 64)
PROVINCES = """
BJ 11 京 北京市 Beijing
TJ 12 津 天津市 Tianjin
HE 13 冀 河北省 Hebei
SX 14 晋 山西省 Shanxi
NM 15 蒙 内蒙古自治区 Inner_Mongolia
LN 21 辽 辽宁省 Liaoning
JL 22 吉 吉林省 Jilin
HL 23 黑 黑龙江省 Heilongjiang
SH 31 沪 上海市 Shanghai
JS 32 苏 江苏省 Jiangsu
ZJ 33 浙 浙江省 Zhejiang
AH 34 皖 安徽省 Anhui
FJ 35 闽 福建省 Fujian
JX 36 赣 江西省 Jiangxi
SD 37 鲁 山东省 Shandong
HA 41 豫 河南省 Henan
HB 42 鄂 湖北省 Hubei
HN 43 湘 湖南省 Hunan
GD 44 粤 广东省 Guangdong
GX 45 桂 广西壮族自治区 Guangxi
HI 46 琼 海南省 Hainan
CQ 50 渝 重庆市 Chongqing
SC 51 川 四川省 Sichuan
GZ 52 贵 贵州省 Guizhou
YN 53 云 云南省 Yunnan
XZ 54 藏 西藏自治区 Xizang
SN 61 陕 陕西省 Shaanxi
GS 62 甘 甘肃省 Gansu
QH 63 青 青海省 Qinghai
NX 64 宁 宁夏回族自治区 Ningxia
XJ 65 新 新疆维吾尔自治区 Xinjiang
TW 71 台 台湾省 Taiwan
HK 81 港 香港特别行政区 Hong_Kong
MO 82 澳 澳门特别行政区 Macao
""".strip().splitlines()
YIELDS = [
    ("food", "农产", "🌾", "#a59143", "cny", "元"),
    ("production", "工业", "⚒", "#a77854", "cny", "元"),
    ("gold", "经济", "◈", "#c49b47", "cny", "元"),
    ("science", "科技", "⚛", "#478b9e", "cny", "元"),
    ("culture", "文化", "▤", "#936586", "int", "个"),
]
METRICS = ("population", "gdp", "gdp_per_capita", "growth", *(y[0] for y in YIELDS))
CITY_NOTE = "人口为 Natural Earth 所列历史都市区估计，范围与年份并不统一。六位编号仅用于本图。"
CITY_NOTE_EN = "Natural Earth historical metro estimates vary in date and extent. Six-digit IDs are internal atlas identifiers."
CITY_NOTE_HANT = "人口為 Natural Earth 所列歷史都會區估計，範圍與年份並不統一。六位編號僅用於本圖。"
SOURCE_COPY = {
    "natural_earth": ("Natural Earth 中國視角、地理與歷史城市估計",
        "中國視角國界、省級邊界和城市點。POP_MAX 為歷史都會區人口估計，年份與範圍因地點而異。",
        "China-view boundaries, provinces and place points. POP_MAX estimates historical metro populations with varying dates and areas.",
        "地圖輪廓、城市、人口估計、水系與交通", "Boundaries, places, population, rivers and transport"),
    "etopo": ("NOAA ETOPO1 全球地形與水深",
        "ETOPO1 2009 年一角分高程與水深模型，按公開地圖的六邊形網格重採樣。",
        "ETOPO1 2009 one arc-minute relief resampled onto public atlas hexes.",
        "高程、地形起伏、水深", "Elevation, relief and depth"),
    "wri": ("全球電廠資料庫",
        "WRI 與合作機構的 v1.3.0 歷史名錄，選取六類燃料中裝機至少 500 MW 的有座標紀錄。",
        "WRI and partners, historical v1.3.0 inventory. Six fuel types and reported capacity of at least 500 MW.",
        "電廠點位與裝機容量", "Power plants and reported nameplate capacity"),
    "unesco": ("世界遺產名錄 WHC001",
        "UNESCO WHC001。篩選 ISO CN 條目，保留名稱、列入年份及來源代表點。",
        "WHC001 records filtered by ISO CN, with names, inscription years and representative points.",
        "世界遺產代表點", "Representative World Heritage points"),
    "usgs": ("USGS 歷史地震目錄",
        "USGS ComCat，1970 至 2020 年，查詢紀錄的震級至少為 6。",
        "USGS ComCat, 1970–2020, queried for events of magnitude 6 or higher.",
        "地震顧問與網格計數", "Earthquake panel and counts per hex"),
    "hilda": ("HILDA+ 2019 土地利用",
        "Winkler 等人的 2019 年土地利用狀態資料。依地類取樣並彙總，草地與灌叢合併。",
        "Winkler et al., 2019 land-use states, classified and aggregated. Grassland and shrubland share a class.",
        "土地利用與植被類樣點占比", "Land use and vegetated land-class sample share"),
    "chelsa": ("CHELSA 氣候常年值",
        "CHELSA v2.1 BIO1 與 BIO12，1981–2010 年常年值，30 角秒資料重採樣至陸地格。",
        "CHELSA v2.1 BIO1 and BIO12, 1981–2010, 30 arc-second data resampled to atlas land hexes.",
        "年均氣溫與年降水量", "Mean annual temperature and annual precipitation"),
}


def read(path):
    return json.loads(path.read_bytes())


def write(path, obj):
    path.write_bytes((json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8"))


def forward(lon, lat):
    rho = EARTH * np.sqrt(C - 2 * N * np.sin(np.radians(lat))) / N
    theta = N * (np.radians(lon) - LON0)
    return rho * np.sin(theta), RHO0 - rho * np.cos(theta)


def i18n(zh, en, traditional=None):
    return {"zh-Hans": zh, "zh-Hant-CN": traditional or zh, "zh-Hant-TW": traditional or zh, "en": en}


def polygons(geometry):
    if geometry.geom_type == "Polygon":
        yield geometry
    elif hasattr(geometry, "geoms"):
        for part in geometry.geoms:
            yield from polygons(part)


def lines(geometry):
    if geometry.geom_type == "LineString" and not geometry.is_empty:
        yield geometry
    elif hasattr(geometry, "geoms"):
        for part in geometry.geoms:
            yield from lines(part)


class Atlas:
    def __init__(self, cache):
        self.cache = cache
        countries = self.features("ne_10m_admin_0_countries_chn")
        owned = {f["properties"]["ADM0_A3"]: sh.make_valid(shape(f["geometry"]))
                 for f in countries if f["properties"]["SOV_A3"] == "CH1"}
        view = sh.union_all(list(owned.values()))
        projected = sh.transform(view, forward, interleaved=False)
        min_x, low_y, high_x, max_y = projected.bounds
        self.min_x, self.max_y = float(min_x), float(max_y)
        self.width = float(high_x - min_x + 2 * MARGIN)
        self.height = float(max_y - low_y + 2 * MARGIN)
        self.grid = HexGrid.covering(self.width, self.height, RADIUS)
        self.centers = np.array([self.grid.center(*self.grid.col_row(i)) for i in range(self.grid.size)])
        points = sh.points(self.centers)
        self.area = self.project(view)
        self.geographic_area = view
        inside = sh.intersects(self.area, points)
        states = self.features("ne_10m_admin_1_states_provinces")
        grouped = {}
        for f in states:
            p = f["properties"]
            suffix = {"TWN": "TW", "HKG": "HK", "MAC": "MO"}.get(p["adm0_a3"])
            if p["adm0_a3"] == "CHN":
                suffix = "HI" if p["geonunit"] == "Paracel Islands" else (p["iso_3166_2"] or "")[3:]
            if suffix:
                grouped.setdefault(suffix, []).append(sh.make_valid(shape(f["geometry"])))
        self.provinces, shapes = [], []
        for row in PROVINCES:
            key, code, abbr, name, english = row.split()
            raw = {"HK": owned["HKG"], "MO": owned["MAC"]}.get(key)
            if raw is None:
                raw = sh.intersection(sh.union_all(grouped[key]), view)
            geo = self.project(raw)
            central = max(polygons(geo), key=lambda g: g.area).representative_point()
            self.provinces.append(dict(code=code + "0000", abbr=abbr, name=name, name_en=english.replace("_", " "),
                                       name_i18n=PROVINCE_LABELS[code + "0000"],
                                       label=dict(x=round(central.x, 3), y=round(central.y, 3), angle=0, size=1)))
            shapes.append(geo)
        self.province_tree = sh.STRtree(shapes)
        self.owner = np.full(self.grid.size, -1, dtype=int)
        found, regions = self.province_tree.query(points, predicate="intersects")
        self.owner[found] = regions
        unassigned = np.flatnonzero(inside & (self.owner < 0))
        self.owner[unassigned] = self.province_tree.nearest(points[unassigned])
        assert np.all(self.owner[inside] >= 0)
        land = self.physical("ne_50m_land")
        lakes = self.physical("ne_50m_lakes")
        self.owner[(self.owner < 0) & sh.intersects(land, points)] = -2
        self.lake = sh.intersects(lakes, points)
        self.boundaries = self.linework(countries)
        self.cities = self.city_records()
        self.indices = np.full(self.grid.size, -1, dtype=int)
        for index, city in enumerate(self.cities):
            cell = city["cell"]
            city["footprint"] = [cell]
            if self.indices[cell] < 0:
                self.indices[cell] = index
        self.lake[self.indices >= 0] = False

    def features(self, name):
        return read(self.cache / (name + ".geojson"))["features"]

    def project(self, geometry):
        return sh.transform(geometry, self.xy, interleaved=False)

    def xy(self, lon, lat):
        x, y = forward(lon, lat)
        return x - self.min_x + MARGIN, self.max_y - y + MARGIN

    def inverse(self, x, y):
        xx, dy = x + self.min_x - MARGIN, RHO0 - self.max_y - MARGIN + y
        rho = np.hypot(xx, dy)
        return np.degrees(LON0 + np.arctan2(xx, dy) / N), np.degrees(
            np.arcsin(np.clip((C - (rho * N / EARTH) ** 2) / (2 * N), -1, 1)))

    def physical(self, name):
        geometries = []
        for f in self.features(name):
            g = sh.make_valid(shape(f["geometry"]))
            if g.intersects(WINDOW):
                geometries.append(self.project(g.intersection(WINDOW)))
        return sh.union_all(geometries)

    def locate(self, lon, lat):
        x, y = map(float, self.xy(lon, lat))
        p = Point(x, y)
        if not self.area.covers(p):
            return None
        cell = self.grid.cell_at(x, y)
        match = self.province_tree.query(p, predicate="intersects")
        region = int(match[0] if len(match) else self.province_tree.nearest(p))
        return dict(x=round(x, 5), y=round(y, 5), cell=cell, province=self.provinces[region]["code"])

    def city_records(self):
        candidates = []
        for feature in self.features("ne_10m_populated_places"):
            p = feature["properties"]
            if p["ADM0_A3"] not in {"CHN", "HKG", "MAC", "TWN"}:
                continue
            lon, lat = feature["geometry"]["coordinates"]
            loc = self.locate(lon, lat)
            if loc:
                candidates.append((p, loc))
        candidates.sort(key=lambda row: (-row[0]["POP_MAX"], row[0]["NE_ID"]))
        counts, cities = Counter(), []
        provinces = {p["code"]: (i, p) for i, p in enumerate(self.provinces)}
        for p, loc in candidates:
            region, province = provinces[loc.pop("province")]
            code = province["code"]
            counts[code] += 1
            name = p["NAME_ZH"] or p["NAME"]
            en = p["NAME_EN"] or p["NAME"]
            name_i18n = i18n(name, en, p["NAME_ZHT"])
            name_i18n["zh-Hant-CN"] = name_i18n["zh-Hant-TW"] = (
                p["NAME_ZHT"] or name).replace("臺", "台")
            if p["ADM0_A3"] in {"HKG", "MAC"}:
                level = "sar"
            elif p["ADM0_A3"] == "TWN":
                level = "taiwan_special"
            elif code[:2] in {"11", "12", "31", "50"} and p["FEATURECLA"] in {
                "Admin-0 capital", "Admin-1 capital"
            }:
                level = "municipality"
            else:
                level = "prefecture_city"
            if self.owner[loc["cell"]] < 0:
                self.owner[loc["cell"]] = region
            cities.append(dict(
                **loc, id=code[:2] + f"{counts[code]:04d}", name=name, full=name,
                name_en=en, name_i18n=name_i18n, full_i18n=name_i18n,
                province=province["abbr"], province_code=code, admin_level=level,
                capital=p["ADM0_A3"] == "CHN" and bool(p["ADM0CAP"]),
                provincial_capital=p["FEATURECLA"] == "Admin-1 capital",
                population=p["POP_MAX"] if p["POP_MAX"] > 0 else None,
                yields=dict.fromkeys(y[0] for y in YIELDS), gdp=None, growth=None,
                footprint=[], ranks=dict.fromkeys(METRICS), peers=[],
                caveats=[CITY_NOTE], caveats_en=[CITY_NOTE_EN], caveats_zh_hant=[CITY_NOTE_HANT],
                natural_earth_id=p["NE_ID"],
            ))
        for rank, city in enumerate(cities, 1):
            if city["population"] is not None:
                city["ranks"]["population"] = rank
        return cities

    def flat(self, line):
        return np.round(sh.get_coordinates(line), 2).ravel().tolist()

    def linework(self, countries):
        clip = box(0, 0, self.width, self.height)
        labels = []
        neighboring = []
        for f in countries:
            p = f["properties"]
            if p["SOV_A3"] == "CH1":
                continue
            geo = sh.make_valid(shape(f["geometry"]))
            if not geo.intersects(WINDOW):
                continue
            visible = self.project(geo.intersection(WINDOW)).intersection(clip)
            land = list(polygons(visible))
            if not land:
                continue
            label = max(land, key=lambda g: g.area).representative_point()
            if sum(g.area for g in land) > 25000:
                labels.append(dict(x=round(label.x, 2), y=round(label.y, 2),
                                   name_i18n=i18n(p["NAME_ZH"] or p["NAME"], p["NAME_EN"] or p["NAME"], p["NAME_ZHT"])))
            neighboring.extend(self.flat(line) for line in lines(visible.boundary.simplify(5))
                               if line.length > 30)
        rings = [self.flat(p.exterior) for p in polygons(self.area.simplify(0.8, preserve_topology=True))]
        return dict(neighbors=neighboring, labels=labels, land_rings=rings)

    def elevation(self):
        tiles = []
        for start in range(-5, 65, 5):
            with netcdf_file(self.cache / f"etopo_{start}.nc", mmap=False) as tile:
                alt = tile.variables["altitude"].data
                assert alt.shape == (301, 7201)
                tiles.append(alt[:-1].copy() if start < 60 else alt.copy())
        raster = np.vstack(tiles)
        offsets = np.array([(x, y) for x in (-14, 0, 14) for y in (-14, 0, 14)])
        sample = self.centers[:, None, :] + offsets
        lon, lat = self.inverse(sample[:, :, 0], sample[:, :, 1])
        ix = np.rint((lon - 45) * 60).astype(int)
        iy = np.rint((lat + 5) * 60).astype(int)
        assert ix.min() >= 0 and ix.max() < raster.shape[1] and iy.min() >= 0 and iy.max() < raster.shape[0]
        z = raster[iy, ix]
        assert z.min() >= -12000 and z.max() <= 9000
        return np.rint(z.mean(axis=1)).astype(int), z.max(axis=1), z.std(axis=1)

    def land_cover(self):
        raw = (self.cache / "hilda2019.ziprange").read_bytes()
        signature, *header = struct.unpack_from("<4s5H3I2H", raw)
        offset = 30 + header[-2] + header[-1]
        assert signature == b"PK\x03\x04" and b"2019_states" in raw[30:offset]
        crc, compressed, size = header[-5:-2]
        tiff = zlib.decompress(raw[offset:offset + compressed], -15)
        assert len(tiff) == size and zlib.crc32(tiff) == crc
        with MemoryFile(tiff) as memory, memory.open() as raster:
            assert raster.crs.to_epsg() == 4326 and raster.res == (0.01, 0.01)
            sub = raster.read(1, window=Window(23400, 2700, 10000, 9000))
        offsets = np.array([(x, y) for x in (-14, 0, 14) for y in (-14, 0, 14)])
        sample = self.centers[:, None, :] + offsets
        lon, lat = self.inverse(sample[:, :, 0], sample[:, :, 1])
        ix, iy = np.floor((lon - 54) * 100).astype(int), np.floor((63 - lat) * 100).astype(int)
        assert ix.min() >= 0 and ix.max() < sub.shape[1] and iy.min() >= 0 and iy.max() < sub.shape[0]
        states = sub[iy, ix]
        classes = {11: 9, 22: 7, 33: 6, 44: 3, 55: 5, 66: 10}
        counts = np.array([(states == code).sum(axis=1) for code in classes])
        maximum = counts.max(axis=0)
        dominant = np.where(maximum > 0, np.array(list(classes.values()))[counts.argmax(axis=0)], 0)
        observed = (states != 99).sum(axis=1)
        valid = np.maximum(1, observed)
        by_class = {key: np.rint(count * 100 / valid).astype(int).tolist()
                    for key, count in zip(("developed", "crop", "pasture", "forest", "grass"), counts)}
        by_class.update(shrub=[0] * self.grid.size, wetland=[0] * self.grid.size)
        vegetation = [
            round(int(n) / int(d), 6) if d and self.owner[i] >= 0 else None
            for i, (n, d) in enumerate(zip(counts[1:5].sum(axis=0), observed))
        ]
        return dominant, by_class, vegetation

    def world(self):
        elev, high, deviation = self.elevation()
        water = np.where(self.owner == -1, np.where(elev >= -200, 2, 1), 0)
        water[self.lake] = 3
        self.owner[self.lake] = -1
        relief = np.select([elev >= 2700, (elev >= 2300) | (deviation >= 260), deviation >= 85],
                           [3, 2, 1], default=0)
        relief[water > 0] = 0
        dominant, percentages, self.vegetation = self.land_cover()
        dominant[water > 0] = 0
        cover_rows = [
            ("none", "未收录土地覆盖", "#858d71"), ("forest_deciduous", "阔叶林", "#2d7a4f"),
            ("forest_evergreen", "针叶林", "#1a4d2e"), ("forest_mixed", "林地", "#24633e"),
            ("scrub", "灌丛", "#6c845a"), ("grassland", "草地与灌丛", "#4a9d6f"),
            ("pasture", "牧场", "#68a86f"), ("cropland", "耕地", "#b79b49"),
            ("wetland", "湿地", "#3b7a75"), ("urban", "城镇", "#c4b59a"),
            ("barren", "稀疏或无植被", "#9e9078"), ("ice", "冰雪", "#d9e4ec"),
        ]
        rivers = []
        for f in self.features("ne_50m_rivers_lake_centerlines"):
            g = shape(f["geometry"])
            if g.intersects(WINDOW):
                visible = self.project(g.intersection(WINDOW)).intersection(box(0, 0, self.width, self.height))
                p = f["properties"]
                rivers.extend(dict(name=p.get("name_zh") or p.get("name") or "未命名水系",
                                   rank=max(1, p.get("scalerank") or 1), pts=self.flat(line))
                              for line in lines(visible.simplify(3)) if line.length >= 50)
        return dict(
            version=2, projection=dict(type="albers_equal_area_conic", lon0=105, lat1=25, lat2=47, lat0=35,
                                       min_x=self.min_x, max_y=self.max_y, margin=MARGIN),
            grid=self.grid.to_dict(), width=self.width, height=self.height, margin=MARGIN,
            owner=self.owner.tolist(), prefecture=self.indices.tolist(), elev=elev.tolist(),
            elev_max=high.tolist(), water=water.tolist(), relief=relief.tolist(),
            cover=dominant.tolist(), pct=percentages,
            view_scope="natural_earth_china", public_boundaries=self.boundaries,
            provinces=[{k: p[k] for k in ("code", "abbr", "name", "name_en", "name_i18n")} for p in self.provinces],
            prefectures=[dict(code=c["id"], name=c["name"], province_code=c["province_code"]) for c in self.cities],
            rivers=rivers,
            tables=dict(cover=[dict(id=i, key=k, name=n, color=c) for i, (k, n, c) in enumerate(cover_rows)],
                        water=[dict(id=i, name=n) for i, n in enumerate(("陆地", "深海", "近海", "内陆湖"))],
                        relief=[dict(id=i, name=n) for i, n in enumerate(("平原", "丘陵", "山地", "高山"))]),
        )


def acquire(cache, sources, download):
    for source in sources:
        for entry in source["files"]:
            target = cache / entry["file"]
            if download and not target.exists():
                cmd = ["curl", "-fsSL", "--retry", "2", "--max-time", "120"]
                if entry.get("range"):
                    cmd += ["--range", entry["range"].removeprefix("bytes=").removeprefix("bytes ").split("/")[0]]
                part = target.with_suffix(target.suffix + ".part")
                subprocess.run([*cmd, entry["url"], "-o", str(part)], check=True)
                part.rename(target)
            if not target.is_file() or target.stat().st_size != entry["bytes"]:
                raise ValueError(f"Missing input or size mismatch: {target.name}")
            with target.open("rb") as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != entry["sha256"]:
                    raise ValueError(f"Source digest mismatch: {target.name}")


def locations(atlas, lon, lat):
    loc = atlas.locate(lon, lat)
    if loc:
        index = atlas.indices[loc["cell"]]
        loc["prefecture"] = atlas.cities[index]["id"] if index >= 0 else None
    return loc


def plants(atlas):
    categories = dict(Coal="煤电", Gas="燃气", Hydro="水电", Nuclear="核电", Wind="风电", Solar="光伏")
    types = [dict(id=k.lower(), name=v, name_i18n=i18n(v, k), category="energy", emoji="⚡",
                  icon="r-" + k.lower(), color="#b48c57", unit="MW",
                  description="WRI v1.3.0 历史名录，装机至少 500 MW。", source="wri")
             for k, v in categories.items()]
    items, national, provinces = [], {}, {}
    abbr = {p["code"]: p["abbr"] for p in atlas.provinces}
    with (atlas.cache / "plants.csv").open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            fuel = row["primary_fuel"]
            if row["country"] not in {"CHN", "TWN"} or fuel not in categories or not row["capacity_mw"]:
                continue
            capacity = float(row["capacity_mw"])
            if capacity < 500:
                continue
            loc = locations(atlas, float(row["longitude"]), float(row["latitude"]))
            if loc:
                province, kind = abbr[loc["province"]], fuel.lower()
                items.append(dict(**{**loc, "province": province}, id=row["gppd_idnr"],
                                  name=row["name"], type=kind, value=capacity))
                for group in (national, provinces.setdefault(province, {})):
                    count = group.setdefault(kind, dict(count=0, value=0, unit="MW"))
                    count["count"] += 1
                    count["value"] = round(count["value"] + capacity, 4)
    return dict(types=types, items=items, summary=dict(national=national, provinces=provinces,
                note="WRI 历史清单的装机容量。仅统计地图覆盖内且符合阈值的记录。"))


def infrastructure(atlas):
    data = dict(version=2, vintage="Natural Earth 1:10m, pinned snapshot", sources=["natural_earth"],
                rules={"text": "历史名录中的公开民用点位。缺少同口径吞吐和客流。"},
                road_classes=[dict(id="expressway", name="高速公路",
                                   name_i18n=i18n("高速公路", "Expressways"))], rail_tiers=[],
                roads=transport(atlas, "roads.zip", "expressway", b"1"),
                rail=[], rail_unclassified=transport(atlas, "railways.zip", "featurecla", b"Railroad"),
                ports=[], airports=[])
    for key in ("ports", "airports"):
        for f in atlas.features("ne_10m_" + key):
            p = f["properties"]
            if key == "airports" and "military" in p["type"].lower():
                continue
            loc = locations(atlas, *f["geometry"]["coordinates"][:2])
            if not loc:
                continue
            city = loc.pop("prefecture")
            name = p.get("name_zh") or p["name"]
            record = dict(**loc, name=name, name_i18n=i18n(name, p.get("name_en") or p["name"]),
                          city=city, rank=None, id=str(p["ne_id"]))
            if key == "ports":
                record.update(type="coastal" if atlas.area.boundary.distance(Point(loc["x"], loc["y"])) <= 50 else "inland",
                              cargo_million_tons=None)
            else:
                record.update(type="international" if p["type"] == "major" else "domestic",
                              passengers_million=None)
            data[key].append(record)
    return data


def transport(atlas, filename, field, value):
    edges = set()
    with ZipFile(atlas.cache / filename) as archive:
        stem = next(n[:-4] for n in archive.namelist() if n.endswith(".shp"))
        assert b"GCS_WGS_1984" in archive.read(stem + ".prj")
        table = archive.read(stem + ".dbf")
        count, header, stride = struct.unpack_from("<IHH", table, 4)
        offset, columns = 1, {}
        for pos in range(32, header - 1, 32):
            length = table[pos + 16]
            columns[table[pos:pos + 11].split(b"\0")[0].decode()] = slice(offset, offset + length)
            offset += length
        with archive.open(stem + ".shp") as stream:
            stream.read(100)
            for index in range(count):
                _, words = struct.unpack(">ii", stream.read(8))
                record = stream.read(2 * words)
                row = table[header + index * stride:header + (index + 1) * stride]
                if row[:1] == b"*" or row[columns[field]].strip() != value:
                    continue
                if struct.unpack_from("<i", record)[0] != 3:
                    continue
                bounds = box(*struct.unpack_from("<4d", record, 4))
                if not bounds.intersects(WINDOW):
                    continue
                parts, total = struct.unpack_from("<ii", record, 36)
                starts = [*struct.unpack_from(f"<{parts}i", record, 44), total]
                coords = list(struct.iter_unpack("<dd", record[44 + 4 * parts:]))
                ref = row[columns["label"]].strip().decode("utf-8") or None if "label" in columns else None
                for start, end in zip(starts, starts[1:]):
                    geo = LineString(coords[start:end])
                    if not atlas.geographic_area.intersects(geo):
                        continue
                    projected = atlas.project(geo.intersection(atlas.geographic_area))
                    for route in lines(projected):
                        positions = np.linspace(0, route.length, max(2, math.ceil(route.length / 2) + 1))
                        previous = -1
                        for x, y in sh.get_coordinates(sh.line_interpolate_point(route, positions)):
                            cell = atlas.grid.cell_at(x, y)
                            if cell < 0 or atlas.owner[cell] < 0:
                                previous = -1
                                continue
                            if previous >= 0 and cell != previous and cell in atlas.grid.neighbours(previous):
                                edge = (min(previous, cell), max(previous, cell))
                                edges.add((*edge, "expressway", ref) if field == "expressway" else edge)
                            previous = cell
    return sorted(edges, key=lambda row: (row[0], row[1], (row[3] or "") if len(row) == 4 else ""))


def heritage(atlas):
    rules = {"Cultural": ("cultural", "文明古迹", "Cultural"),
             "Natural": ("natural", "山河名胜", "Natural"),
             "Mixed": ("mixed", "山河名胜", "Mixed")}
    data = read(atlas.cache / "heritage.json")
    assert len(data["results"]) == data["total_count"]
    records = []
    for p in data["results"]:
        shape = p["coordinates"]["geometry"]
        points = shape["coordinates"] if shape["type"] == "MultiPoint" else [shape["coordinates"]]
        loc = next((found for xy in points if (found := locations(atlas, *xy[:2]))), None)
        if loc:
            key, kind, _ = rules[p["category"]]
            name = p["name_zh"] or p["name_en"]
            records.append(dict(**loc, id=p["id_no"], name=name, short=name,
                                name_i18n=i18n(name, p["name_en"]), kind=kind, rule=key,
                                metrics={"year": int(p["date_inscribed"])}, cells=None,
                                description="UNESCO 名录中落在公开地图范围内的代表点。"))
    records.sort(key=lambda p: (p["metrics"]["year"], int(p["id"])))
    for rank, item in enumerate(records, 1):
        item["rank"] = rank
    return dict(version=2, vintage="UNESCO WHC001", sources=["unesco"],
                rules=[dict(id=k, kind=kind, name=name, name_i18n=i18n(kind, name),
                            icon="w-heritage", color="#b4975a", text="UNESCO 世界遗产名录类别。")
                       for k, kind, name in rules.values()],
                national=dict(count=len(records), types=dict(Counter(w["kind"] for w in records))),
                wonders=records)


def earthquakes(atlas):
    src = read(atlas.cache / "quakes.geojson")
    assert src["metadata"]["count"] == len(src["features"])
    events = []
    for feature in src["features"]:
        p = feature["properties"]
        lon, lat, depth = feature["geometry"]["coordinates"]
        loc = locations(atlas, lon, lat)
        if loc:
            date = datetime.fromtimestamp(p["time"] / 1000, timezone.utc).date().isoformat()
            title = p["title"]
            if feature["id"] == "usp00009jd":
                title = title.replace("Man?li", "Manali")
            events.append(dict(**loc, id=feature["id"], type="earthquake", title=title,
                               date=date, magnitude=p["mag"], depth_km=depth, source_url=p["url"]))
    return dict(version=2, vintage="USGS ComCat 1970–2020 UTC", sources=["usgs"],
                rule="1970–2020 年目录，震级≥6；源查询范围 73–136°E、15–55°N。",
                events=events)


def climate(atlas, sources):
    pins = next(source["files"] for source in sources if source["id"] == "chelsa")
    cells = np.flatnonzero(atlas.owner >= 0)
    offsets = np.array([(x, y) for x in range(-21, 22, 3) for y in range(-24, 25, 3)
                        if abs(y) + abs(x) / math.sqrt(3) <= 25])
    positions = atlas.centers[cells, None, :] + offsets
    lon, lat = atlas.inverse(positions[:, :, 0], positions[:, :, 1])
    result = {}
    for band, key, expected_offset in ((1, "annual_temp_c", -273.15), (12, "annual_precip_mm", 0)):
        with TemporaryDirectory(dir=atlas.cache) as directory:
            tiff = Path(directory) / "band.tif"
            with tiff.open("wb") as stream:
                entries = [(int(p["file"].split("-")[1].split(".")[0]), p)
                           for p in pins if p["file"].startswith(f"bio{band}-")]
                for offset, pin in sorted(entries):
                    stream.seek(offset)
                    stream.write((atlas.cache / pin["file"]).read_bytes())
            with rasterio.open(tiff) as src:
                assert src.crs.to_epsg() == 4326 and np.isclose(src.res[0], 1 / 120)
                assert np.isclose(src.scales[0], 0.1) and np.isclose(src.offsets[0], expected_offset)
                rows = np.floor((lat - src.transform.f) / src.transform.e).astype(int)
                cols = np.floor((lon - src.transform.c) / src.transform.a).astype(int)
                assert rows.min() >= 3479 and rows.max() <= 9839
                r, c = int(rows.min()), int(cols.min())
                raster = src.read(1, window=Window(c, r, int(cols.max())-c+1, int(rows.max())-r+1))
                sample = raster[rows-r, cols-c]
                valid = sample != src.nodata
                values = (sample * src.scales[0] + src.offsets[0]) * valid
                counts = valid.sum(axis=1)
                out = [None] * atlas.grid.size
                for i, total, n in zip(cells, values.sum(axis=1), counts):
                    if n:
                        out[i] = round(float(total) / int(n), 2)
                result[key] = out
    return result


def earthquake_counts(atlas):
    rectangles = read(atlas.cache / "quakes.geojson")
    frequency = Counter()
    for feature in rectangles["features"]:
        lon, lat, _ = feature["geometry"]["coordinates"]
        if 73 <= lon <= 136 and 15 <= lat <= 55:
            frequency[atlas.grid.cell_at(*atlas.xy(lon, lat))] += 1
    lon, lat = atlas.inverse(atlas.centers[:, 0], atlas.centers[:, 1])
    # Retain only cells whose complete footprint lies inside the published rectangle.
    covered = (lon >= 73.5) & (lon <= 135.5) & (lat >= 15.25) & (lat <= 54.75) & (atlas.owner >= 0)
    return [frequency[i] if included else None for i, included in enumerate(covered)]


def lens(key, group, labels, units, fmt, source, ramp, note, values, domain=None):
    actual = [value for value in values if value is not None]
    name = i18n(*labels)
    detail = i18n(*note)
    return dict(id=key, group=group, name=name["zh-Hans"], name_i18n=name, unit=units,
                format=fmt, scale="linear", domain=domain or [min(actual), max(actual)],
                source=source, ramp=ramp, higher_is="neutral", description=name["zh-Hans"],
                note=detail["zh-Hans"], note_i18n=detail, values=values)


def assemble(atlas, world, sources):
    cities = atlas.cities
    grids = climate(atlas, sources)
    grids.update(vegetation_proxy=atlas.vegetation, earthquake_events=earthquake_counts(atlas))
    for city in cities:
        city.update({key: values[city["cell"]] for key, values in grids.items()})
    for index, province in enumerate(atlas.provinces):
        province.update(population=None, gdp=None, growth=None, ranks={}, land=None, energy=None,
                        yields=dict.fromkeys(k for k, *_ in YIELDS))
        for key in ("annual_temp_c", "annual_precip_mm"):
            observed = [value for owner, value in zip(atlas.owner, grids[key])
                        if owner == index and value is not None]
            province[key] = round(sum(observed) / len(observed), 2) if observed else None
    population = [city["population"] for city in cities if city["population"] is not None]
    fields = [dict(key=key, label=zh, label_i18n=i18n(zh, en), unit=unit, format=fmt,
                   source=src, higher_is="neutral", description=note)
              for key, zh, en, unit, fmt, src, note in (
                  ("population", "历史都市区人口估计", "Historical metro population estimate", "人", "int", "natural_earth", CITY_NOTE),
                  ("elevation", "所在格平均高程", "Mean elevation of the containing cell", "m", "int", "etopo", "格内采样均值。"),
                  ("gdp", "地区生产总值", "Gross regional product", "元", "cny", "none", "公开版暂无同口径数据。"),
              )]
    additions = [
        lens("vegetation_proxy", "environment", ("植被类样点占比", "Vegetated land-class sample share", "植被類樣點占比"), "%", "pct", "hilda",
             ["#f7ec91", "#bfd36c", "#78b45b", "#388553", "#13543f"],
             ("2019 年 HILDA+ 林地、草灌、牧场和耕地样点占比。有效分母含水域，缺测留空。",
              "Share of valid samples classified as forest, grass/shrub, pasture or cropland in HILDA+ 2019. The denominator includes water.",
              "2019 年 HILDA+ 林地、草灌、牧場和耕地樣點占比。有效分母含水域，缺測留空。"), grids["vegetation_proxy"], [0, 1]),
        lens("earthquake_events", "hazard", ("历史地震记录数", "Historical earthquake records", "歷史地震紀錄數"), "", "int", "usgs",
             ["#f9e1a8", "#ecac65", "#d66a42", "#a53351", "#5b1c42"],
             ("1970–2020 年 USGS 目录中每格震级至少 6 的事件数。查询框边缘及框外留空。",
              "USGS catalog events of magnitude 6 or higher per hex, 1970–2020. The query rectangle margins and exterior are blank.",
              "1970–2020 年 USGS 目錄中每格震級至少 6 的事件數。查詢框邊緣及框外留空。"), grids["earthquake_events"]),
        lens("annual_temp_c", "environment", ("年均气温", "Mean annual temperature", "年均氣溫"), "°C", "float", "chelsa",
             ["#144a91", "#53a0d1", "#f5efde", "#e98b54", "#a12b27"],
             ("CHELSA v2.1 1981–2010 年常年值，格内有效像元均值。",
              "CHELSA v2.1 1981–2010 normals averaged across valid samples within the hex.",
              "CHELSA v2.1 1981–2010 年常年值，格內有效像元均值。"), grids["annual_temp_c"]),
        lens("annual_precip_mm", "environment", ("年降水量", "Annual precipitation", "年降水量"), "mm", "int", "chelsa",
             ["#d9f3ff", "#86c8eb", "#409cd3", "#1667a5", "#103563"],
             ("CHELSA v2.1 1981–2010 年常年值，格内有效像元均值。",
              "CHELSA v2.1 1981–2010 normals averaged across valid samples within the hex.",
              "CHELSA v2.1 1981–2010 年常年值，格內有效像元均值。"), grids["annual_precip_mm"]),
    ]
    for layer in additions:
        fields.append(dict(key=layer["id"], label=layer["name"], label_i18n=layer["name_i18n"],
                           unit=layer["unit"], format=layer["format"], source=layer["source"],
                           higher_is="neutral", description=layer["note"]))
    next(field for field in fields if field["key"] == "population")["label_i18n"] = i18n(
        "历史都市区人口估计", "Historical metro population estimate", "歷史都會區人口估計")
    next(field for field in fields if field["key"] == "gdp")["label_i18n"] = i18n(
        "地区生产总值", "Gross regional product", "地區生產總值")
    columns = ["code", "name", "province", "population", "elevation", "gdp", *grids, "cell"]
    prefs = dict(vintage="Natural Earth historical city points / ETOPO1", fields=fields, columns=columns,
                 rows=[[c["id"], c["name"], c["province"], c["population"], c["elevation"],
                        c["gdp"], *(c[key] for key in grids), c["cell"]] for c in cities])
    lenses = dict(vintage="Natural Earth / NOAA ETOPO1", groups=[
        dict(id="public", name="人口与地形", name_i18n=i18n("人口与地形", "Population and terrain", "人口與地形")),
        dict(id="environment", name="气候与地表", name_i18n=i18n("气候与地表", "Climate and land cover", "氣候與地表")),
        dict(id="hazard", name="灾害记录", name_i18n=i18n("灾害记录", "Hazard records", "災害紀錄"))], lenses=[
        dict(id="population", group="public", name="历史都市区人口估计",
             name_i18n=i18n("历史都市区人口估计", "Historical metro population estimate", "歷史都會區人口估計"),
             unit="人", format="int", scale="log", domain=[min(population), max(population)],
             source="natural_earth", ramp=["#ffedac","#edb544","#d87916","#aa410e","#67230e"], higher_is="neutral",
             description=CITY_NOTE, note=CITY_NOTE, note_i18n=i18n(CITY_NOTE, CITY_NOTE_EN,CITY_NOTE_HANT),
             values=[cities[i]["population"] if i >= 0 else None for i in atlas.indices]),
        dict(id="elevation", group="public", name="平均高程", name_i18n=i18n("平均高程", "Mean elevation"),
             unit="m", format="int", scale="linear", domain=[0, 5500], source="etopo",
             ramp=["#457678", "#c4a86e", "#ece1c7"], higher_is="neutral",
             description="NOAA ETOPO1 格内九点平均。", note="陆地格的九点采样平均。",
             note_i18n=i18n("陆地格的九点采样平均。", "Mean of nine samples within each land cell.", "陸地格的九點取樣平均。"),
             values=[z if owner >= 0 else None for z, owner in zip(world["elev"], world["owner"])]),
        *additions])
    yields = [dict(key=k, label=zh, icon=k, emoji=emoji, color=color, format=fmt, unit=unit,
                   description="公开版暂无同口径数据。") for k, zh, emoji, color, fmt, unit in YIELDS]
    return dict(world=world, cities=cities, provinces=atlas.provinces, prefectures=prefs, lenses=lenses,
                nation=dict(vintage="Public sources with mixed dates", year=0, gdp_vintage="",
                            nation=dict(population=None, gdp=None, yields=dict.fromkeys(k for k, *_ in YIELDS)),
                            yields=yields, industries={}),
                resources=plants(atlas), infrastructure=infrastructure(atlas),
                disasters=earthquakes(atlas), sources=sources)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=ROOT / ".atlas-cache")
    parser.add_argument("--fetch", action="store_true", help="fetch the exact pinned input snapshots")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    sources = read(ROOT / "scripts" / "nationwide-sources.json")
    acquire(args.cache, sources, args.fetch)
    for source in sources:
        traditional, desc_hant, desc_en, use_hant, use_en = SOURCE_COPY[source["id"]]
        source["title_i18n"] = i18n(source["title"], source["title_en"], traditional)
        source["description_i18n"] = i18n(source["description"], desc_en, desc_hant)
        source["used_for_i18n"] = i18n(source["used_for"], use_en, use_hant)
    atlas = Atlas(args.cache)
    world = atlas.world()
    for city in atlas.cities:
        city["elevation"] = world["elev"][city["cell"]]
    products = assemble(atlas, world, sources)
    output = ROOT / "atlas"
    output.mkdir(exist_ok=True)
    temporary = output / "atlas.tmp"
    write(temporary, products)
    temporary.replace(output / "atlas.json")
    write(output / "wonders.json", heritage(atlas))
    print(f'{len(atlas.provinces)} regions, {len(atlas.cities)} places, {atlas.grid.size} cells')


PROVINCE_LABELS = read(ROOT / "contracts" / "cnciv_i18n_v2.json")["provinces_34"]


if __name__ == "__main__":
    main()
