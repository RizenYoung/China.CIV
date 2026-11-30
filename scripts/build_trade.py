"""Publish CEADs 2017 intermediate-use flows between four statistical regions."""

import argparse
from collections import defaultdict
from hashlib import file_digest
import json
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1]
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
URL = "https://zenodo.org/api/records/5079345/files/MRIO2017_42+CEADS.xlsx/content"
SHA256 = "73373c736bfadf6da4d9c7a1cfcab437d6d514bf0d6424b38bae243369ab01b5"
PROVINCE_CODES = "11 12 13 14 15 21 22 23 31 32 33 34 35 36 37 41 42 43 44 45 46 50 51 52 53 54 61 62 63 64 65".split()
REGIONS = [
    ("east", "东部地区", "Eastern China", "11 12 13 31 32 33 35 37 44 46"),
    ("central", "中部地区", "Central China", "14 34 36 41 42 43"),
    ("west", "西部地区", "Western China", "15 45 50 51 52 53 54 61 62 63 64 65"),
    ("northeast", "东北地区", "Northeastern China", "21 22 23"),
]
CONVERTER = OpenCC("s2t")


def i18n(zh, en):
    traditional = CONVERTER.convert(zh)
    return {"zh-Hans": zh, "zh-Hant-CN": traditional, "zh-Hant-TW": traditional, "en": en}


def rows(book, sheet, labels):
    with book.open(f"xl/worksheets/{sheet}.xml") as stream:
        for _, row in ET.iterparse(stream, events=("end",)):
            if row.tag != NS + "row":
                continue
            cells = {}
            for cell in row:
                value = cell.findtext(NS + "v")
                if value is not None:
                    column = cell.attrib["r"].rstrip("0123456789")
                    cells[column] = labels[int(value)] if cell.get("t") == "s" else value
            yield int(row.attrib["r"]), cells
            row.clear()


def build(workbook, cities):
    with workbook.open("rb") as stream:
        if file_digest(stream, "sha256").hexdigest() != SHA256:
            raise ValueError("CEADs workbook SHA-256 differs from the pinned release")
    lookup = {p: region for region, _, _, codes in REGIONS for p in codes.split()}
    zones = []
    for region, zh, en, codes in REGIONS:
        provinces = [code + "0000" for code in codes.split()]
        zones.append(dict(id=region, name=zh, name_i18n=i18n(zh, en), short=zh[:2],
                          provinces=provinces, cities=[c["id"] for c in cities if c["province"] in provinces],
                          anchor=None))
    totals = defaultdict(float)
    breakdown = defaultdict(lambda: defaultdict(float))
    with ZipFile(workbook) as book:
        labels = ["".join(si.itertext()) for si in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        provinces = [cols["B"] for n, cols in rows(book, "sheet4", labels) if 2 <= n <= 32]
        regions = {name: lookup[code] for name, code in zip(provinces, PROVINCE_CODES, strict=True)}
        sectors = {cols["A"]: i18n(cols["B"], cols["C"])
                   for n, cols in rows(book, "sheet5", labels) if 2 <= n <= 43}
        for number, cells in rows(book, "sheet2", labels):
            if number > 1306:
                break
            if number == 2:
                columns = list(cells)[:31]
                if [cells[col] for col in columns] != provinces:
                    raise ValueError("CEADs province metadata differs from matrix")
            if number == 3:
                if cells.pop("B") != "单位：万元":
                    raise ValueError("Unexpected CEADs units")
                matrix = list(cells)[:1302]
                if matrix[::42] != columns or len(matrix) != 1302:
                    raise ValueError("Unexpected CEADs matrix dimensions")
                destinations = [regions[name] for name in provinces for _ in range(42)]
            if number >= 5:
                block, sector = divmod(number - 5, 42)
                origin, key = regions[provinces[block]], f"{sector + 1:02d}"
                if (sector == 0 and cells.get("A") != provinces[block]) or cells["C"] != key or cells["B"] != sectors[key]["zh-Hans"]:
                    raise ValueError("CEADs sector metadata differs from matrix")
                for destination, column in zip(destinations, matrix, strict=True):
                    value = float(cells[column])
                    if origin != destination:
                        totals[origin, destination] += value
                        breakdown[origin, destination][key] += value
    if len(totals) != 12 or any(len(values) != 42 for values in breakdown.values()):
        raise ValueError("Incomplete CEADs regional flows")
    flows = []
    for (origin, destination), value in sorted(totals.items()):
        rows_by_amount = sorted(breakdown[origin, destination].items(), key=lambda pair: -pair[1])
        flows.append(dict(a=origin, b=destination, value_cny_billion=round(value / 100000, 6),
                          year=2017, tons_k=None, mode=None,
                          sectors=[dict(name=sectors[key]["zh-Hans"], name_i18n=sectors[key],
                                        value_cny_billion=round(amount / 100000, 6))
                                   for key, amount in rows_by_amount]))
    title = i18n("CEADs 中国省际多区域投入产出表", "CEADs China provincial multiregional input-output table")
    rule = i18n("2017 年模型估算，汇总四大地区间 42 部门的中间投入，含服务，排除区内交易、最终需求和进口。",
                "2017 modelled intermediate inputs across four regions and 42 sectors. Includes services and excludes within-region transactions, final demand and imports.")
    note = i18n("金额按当年人民币计。地图箭头表示供给地区到使用地区，来源未提供运输线路、方式或运量。",
                "Amounts are in current CNY. Arrows show supplying to consuming regions. The source provides no freight routes, modes or tonnage.")
    source = dict(id="ceads", title=title["zh-Hans"], title_i18n=title, publisher="Zheng et al. / CEADs",
                  vintage="2017", license="CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/",
                  homepage="https://doi.org/10.5281/zenodo.5079345",
                  description=rule["zh-Hans"], description_i18n=rule,
                  used_for=note["zh-Hans"], used_for_i18n=note,
                  files=[dict(file="MRIO2017_42+CEADS.xlsx", url=URL, retrieved="2026-11-28",
                              bytes=48858217, sha256=SHA256)])
    return dict(version=1, vintage="CEADs 2017", sources=["ceads"], source=source, zones=zones,
                rule=rule["zh-Hans"], rule_i18n=rule, path_note=note["zh-Hans"], path_note_i18n=note,
                routes=[], modes=[], flows=flows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    args = parser.parse_args()
    atlas = ROOT / "atlas"
    cities = json.loads((atlas / "atlas.json").read_bytes())["cities"]
    trade = build(args.workbook, cities)
    (atlas / "trade.json").write_bytes((json.dumps(trade, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8"))
