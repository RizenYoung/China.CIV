"""Generate the fictional atlas with Python's standard library and no input files."""

import json
from math import sqrt
from pathlib import Path

COLS, ROWS, RADIUS = 26, 18, 25
WIDTH, HEIGHT = sqrt(3) * RADIUS, 1.5 * RADIUS
SCOPE = "虚构演示数据"
SOURCE = "fictional_sample"
YIELDS = [
    ("food", "粮食", "🌾", "#7fbf3f", "人", 8),
    ("production", "生产", "⚙", "#e08e36", "人", 5),
    ("gold", "财政", "●", "#f2c94c", "cny", 1),
    ("science", "科技", "🔬", "#4ea8de", "人", 12),
    ("culture", "文化", "♪", "#c77dff", "人", 20),
]


def center(col, row):
    return round(WIDTH * (col + 0.5 * (row % 2)), 6), HEIGHT * row


def build():
    regions = [
        ("990100", "岚", "青岚地区", "Mist Ridge", 7, 5),
        ("990200", "禾", "禾湾地区", "Grain Bay", 10, 13),
        ("990300", "港", "星港地区", "Star Harbour", 18, 8),
    ]
    towns = [
        ("990301", "星桥", "Starbridge", 2, 19, 8, 520000),
        ("990101", "青穗", "Greenstalk", 0, 9, 6, 340000),
        ("990201", "禾灯", "Grainlight", 1, 11, 13, 210000),
        ("990302", "白帆", "Whitesail", 2, 16, 11, 120000),
    ]
    cities = []
    for code, name, english, region, col, row, people in towns:
        x, y = center(col, row)
        gdp = people * (31000 + col * 5200)
        cities.append(dict(
            id=code, name=name, full=name + "城", name_en=english, full_en=english,
            province=regions[region][1], province_code=regions[region][0],
            admin_level="prefecture_city", capital=False, provincial_capital=code != "990302",
            x=x, y=y, cell=row * COLS + col, population=people, employed=people // 2,
            yields={key: gdp if key == "gold" else people // divisor
                    for key, _, _, _, _, divisor in YIELDS},
            gdp=gdp, gdp_year=0, growth=None, median_income=None, home_price=None,
            footprint=[], ranks={"growth": None}, peers=[],
            caveats=[SCOPE],
        ))

    for key in ("population", "gdp", "gdp_per_capita", *(row[0] for row in YIELDS)):
        def value(city):
            if key == "gdp_per_capita":
                return city["gdp"] / city["population"]
            return city["yields"].get(key, city.get(key))

        for rank, city in enumerate(sorted(cities, key=value, reverse=True), 1):
            city["ranks"][key] = rank

    provinces = []
    for index, (code, abbr, name, english, col, row) in enumerate(regions):
        members = [c for c, town in zip(cities, towns) if town[3] == index]
        x, y = center(col, row)
        provinces.append(dict(
            code=code, abbr=abbr, name=name, name_en=english,
            population=sum(c["population"] for c in members), growth=None,
            gdp=sum(c["gdp"] for c in members), gdp_year=0, ranks={},
            yields={key: sum(c["yields"][key] for c in members) for key, *_ in YIELDS},
            label=dict(x=x, y=y, angle=-6, size=24), land=None, energy=None,
        ))

    world = dict(
        version=1,
        projection=dict(type="albers_equal_area_conic", lon0=105.0, lat1=25.0,
                        lat2=47.0, lat0=35.0, min_x=0, max_y=0, margin=0),
        grid=dict(radius=RADIUS, cols=COLS, rows=ROWS),
        width=COLS * WIDTH, height=ROWS * HEIGHT, margin=0,
        owner=[], prefecture=[], elev=[], elev_max=[], water=[], relief=[], cover=[],
        pct={key: [] for key in ("forest", "crop", "pasture", "grass", "shrub", "wetland", "developed")},
        provinces=[{k: p[k] for k in ("code", "abbr", "name", "name_en")} for p in provinces],
        prefectures=[dict(code=c["id"], name=c["full"], province_code=c["province_code"]) for c in cities],
        rivers=[dict(name="岚川", rank=1, pts=[
            value for row in range(4, 14) for value in center(6 + row, row)
        ])],
    )
    cover_types = [
        ("none", "水域", "#1a3a52"), ("forest_deciduous", "阔叶林", "#37744d"),
        ("forest_evergreen", "针叶林", "#24533c"), ("forest_mixed", "混合林", "#2e6245"),
        ("scrub", "灌丛", "#74845b"), ("grassland", "草地", "#6d965c"),
        ("pasture", "牧场", "#84a773"), ("cropland", "耕地", "#b39458"),
        ("wetland", "湿地", "#5b8275"), ("urban", "城镇", "#b9a888"),
        ("barren", "裸岩", "#8f8577"), ("ice", "冰雪", "#dce9e8"),
    ]
    world["tables"] = dict(
        cover=[dict(id=i, key=k, name=n, color=c) for i, (k, n, c) in enumerate(cover_types)],
        water=[dict(id=i, name=n) for i, n in enumerate(("陆地", "深海", "浅海", "湖泊"))],
        relief=[dict(id=i, name=n) for i, n in enumerate(("平原", "丘陵", "山地", "高山"))],
    )
    for row in range(ROWS):
        for col in range(COLS):
            cell = row * COLS + col
            noise = (col * 41 + row * 17 + col * row * 7) % 23
            coast = ((col - 12) / 11) ** 2 + ((row - 8) / 7.7) ** 2
            land = coast < 0.96 + noise / 135
            nearest = min(range(len(towns)), key=lambda i:
                          (col - towns[i][4]) ** 2 + (row - towns[i][5]) ** 2)
            _, _, _, region, cx, cy, _ = towns[nearest]
            urban = land and abs(col - cx) + abs(row - cy) <= 1
            if urban:
                cities[nearest]["footprint"].append(cell)
            elevation = max(15, (15 - col) * 115 + noise * 34 - row * 19) if land else -150
            cover = (9 if urban else 11 if elevation > 1550 else 2 if elevation > 780
                     else 7 if noise % 3 == 0 else 5) if land else 0
            world["owner"].append(region if land else -1)
            world["prefecture"].append(nearest if land else -1)
            world["elev"].append(elevation)
            world["elev_max"].append(elevation + noise * 13 if land else 0)
            world["water"].append(0 if land else 2 if coast < 1.32 else 1)
            world["relief"].append(sum(elevation > bound for bound in (250, 660, 1320)))
            world["cover"].append(cover)
            for key, code in [("forest", 2), ("crop", 7), ("grass", 5), ("developed", 9)]:
                world["pct"][key].append(100 if cover == code else 0)
            for key in ("pasture", "shrub", "wetland"):
                world["pct"][key].append(0)

    indicators = [
        ("population", "示例人口", "Sample population", "int", "人", [0, 550000]),
        ("gdp", "示例产值", "Sample output", "cny", "元", [0, 70_000_000_000]),
    ]
    lenses = [
        dict(id=key, group=SOURCE, name=name, name_en=english, unit=unit, format=fmt,
             scale="linear", domain=domain, ramp=["#435861", "#d8ba63", "#d96c50"],
             higher_is="neutral", source=SOURCE, description=SCOPE,
             note="数据按虚构城市分配，留空的区域用于演示缺值。",
             note_en="Figures are fictional. Blank areas demonstrate missing values.",
             values=[cities[i][key] if i >= 0 and not (key == "gdp" and i == 3) else None
                     for i in world["prefecture"]])
        for key, name, english, fmt, unit, domain in indicators
    ]
    fields = [dict(key=key, label=name, label_en=english, unit=unit, format=fmt,
                   higher_is="neutral", source=SOURCE, description=SCOPE)
              for key, name, english, fmt, unit, _ in indicators]
    yield_defs = [dict(key=key, label=name, icon=key, emoji=emoji, color=color, unit=unit,
                       description=SCOPE) for key, name, emoji, color, unit, _ in YIELDS]
    totals = {key: sum(c[key] for c in cities) for key in ("population", "gdp", "employed")}
    totals["yields"] = {key: sum(c["yields"][key] for c in cities) for key, *_ in YIELDS}
    return dict(
        _meta=dict(scope="fictional", origin="scripts/generate_sample.py",
                   description="Entirely generated terrain, places and figures. No external inputs."),
        world=world, cities=cities, provinces=provinces,
        nation=dict(vintage=SCOPE, year=0, gdp_vintage=SCOPE, nation=totals,
                    yields=yield_defs, industries={}),
        prefectures=dict(vintage=SCOPE, columns=["code", "name", "province", "population", "gdp"],
                         rows=[[c["id"], c["full"], c["province"], c["population"], c["gdp"]]
                               for c in cities], fields=fields),
        lenses=dict(vintage=SCOPE, groups=[dict(id=SOURCE, name="示例指标", name_en="Sample indicators")],
                    lenses=lenses),
        resources=dict(types=[], items=[], summary=dict(note=SCOPE, national={}, provinces={})),
        sources=[dict(id=SOURCE, title="独立生成的虚构地图与数据", title_en="Generated fictional map and figures",
                      publisher="China.CIV", license="示例数据权利范围见 NOTICE.md",
                      description="由 scripts/generate_sample.py 生成，无外部输入。",
                      used_for="地形、城市、人口及产值的界面演示", vintage=SCOPE, files=[])],
    )


if __name__ == "__main__":
    output = Path(__file__).resolve().parents[1] / "sample" / "atlas.json"
    output.parent.mkdir(exist_ok=True)
    output.write_bytes((json.dumps(build(), ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8"))
