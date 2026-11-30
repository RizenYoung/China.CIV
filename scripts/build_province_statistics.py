"""Extract provincial numerical indicators from the 2020 census and 2021 yearbook."""

import argparse
from hashlib import sha256
from html import unescape
import json
from pathlib import Path
import re

import xlrd

ROOT = Path(__file__).resolve().parents[1]
PROVINCES = dict(zip(
    "11 12 13 14 15 21 22 23 31 32 33 34 35 36 37 41 42 43 44 45 46 50 51 52 53 54 61 62 63 64 65".split(),
    "北京 天津 河北 山西 内蒙古 辽宁 吉林 黑龙江 上海 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广东 广西 海南 重庆 四川 贵州 云南 西藏 陕西 甘肃 青海 宁夏 新疆".split(),
    strict=True,
))
INDICATORS = [
    ("population", "常住人口", "常住人口", "Population", "人", "int", "#ffedac #edb544 #d87916 #aa410e #67230e", 0,
     "内地为七普常住人口，港澳为当地政府年底人口，台湾为年底户籍人口。",
     "內地為七普常住人口，港澳為當地政府年底人口，台灣為年底戶籍人口。",
     "Mainland census residents, year-end totals from Hong Kong and Macao authorities, and Taiwan year-end household registrations."),
    ("gdp", "地区生产总值", "地區生產總值", "Gross regional product", "元", "cny", "#f6ddb0 #dda95d #bd7039 #984047 #572443", 1,
     "2020 年当年价格，年鉴表 3-9。", "2020 年當年價格，年鑑表 3-9。", "Current 2020 prices, yearbook table 3-9."),
    ("science", "规上工业研发经费", "規上工業研發經費", "Industrial R&D expenditure", "元", "cny", "#e9e5ff #b8b1e4 #9181c7 #704d9e #44265f", 1,
     "规模以上工业企业研发内部支出，年鉴表 20-7。", "規模以上工業企業研發內部支出，年鑑表 20-7。",
     "Intramural R&D spending by industrial enterprises above designated size, yearbook table 20-7."),
    ("culture", "公共图书馆", "公共圖書館", "Public libraries", "个", "int", "#fee4d4 #e6afa1 #c57a8f #984873 #66274e", 1,
     "公共图书馆机构数，年鉴表 23-27。", "公共圖書館機構數，年鑑表 23-27。", "Number of public library institutions, yearbook table 23-27."),
    ("avg_education_years", "平均受教育年限", "平均受教育年限", "Mean years of schooling", "年", "years", "#e2edff #a0c2ec #699bd4 #456da5 #2f406b", 0,
     "15 岁及以上人口平均受教育年限，七普公报第六号表 2。", "15 歲及以上人口平均受教育年限，七普公報第六號表 2。",
     "Mean years of schooling among people aged 15 and over, census bulletin no. 6, table 2."),
    ("urbanization_rate", "城镇化率", "城鎮化率", "Urbanization rate", "%", "pct", "#d7f1df #82cbb0 #369d94 #176d7c #103956", 0,
     "城区和镇区人口之和除以常住人口，七普 A0101、A0101a、A0101b。", "城區和鎮區人口之和除以常住人口，七普 A0101、A0101a、A0101b。",
     "City and town population divided by total residents, census tables A0101, A0101a and A0101b."),
    ("elderly_65_pct", "65 岁及以上人口占比", "65 歲及以上人口占比", "Population aged 65 and over", "%", "pct", "#fbe4ee #e9b0cc #cd78a4 #993c71 #601d47", 0,
     "按年龄组人数计算，七普 A0302。", "按年齡組人數計算，七普 A0302。", "Share calculated from age-group counts, census table A0302."),
    ("income_per_capita_cny", "人均可支配收入", "人均可支配收入", "Disposable income per capita", "元", "cny", "#fff0b2 #e4be61 #b68a39 #895c25 #553713", 1,
     "全体居民人均可支配收入，年鉴表 6-19。", "全體居民人均可支配收入，年鑑表 6-19。",
     "Mean disposable income per resident, yearbook table 6-19."),
]


def localized(zh, hant, en):
    return {"zh-Hans": zh, "zh-Hant-CN": hant, "zh-Hant-TW": hant, "en": en}


def compact(markup):
    return "".join(unescape(re.sub("<[^>]+>", "", markup)).split())


def table(data):
    sheet = xlrd.open_workbook(file_contents=data).sheet_by_index(0)
    return {"".join(str(row[0]).split()): row for index in range(sheet.nrows)
            if isinstance((row := sheet.row_values(index))[1], float)}


def schooling(data):
    for section in re.findall(r"<table\b[^>]*>(.*?)</table>", data.decode("utf-8"), re.I | re.S):
        rows = [[compact(cell) for cell in re.findall(r"<td\b[^>]*>(.*?)</td>", row, re.I | re.S)]
                for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", section, re.I | re.S)]
        if rows and rows[0] == ["地区", "2020年", "2010年"]:
            return {row[0]: float(row[1]) for row in rows[1:] if len(row) == 3 and row[1]}
    raise ValueError("Missing census bulletin no. 6, table 2")


def build(cache):
    sources = json.loads((ROOT / "scripts" / "province-statistics-sources.json").read_bytes())
    inputs = {}
    for source in sources:
        for f in source["files"]:
            path = cache / f["file"]
            if not path.is_file():
                path = cache / "m2" / f["file"]
            data = path.read_bytes()
            if len(data) != f["bytes"] or sha256(data).hexdigest() != f["sha256"]:
                raise ValueError(f"Source differs from pinned file: {f['file']}")
            inputs[f["file"]] = data
    population, age, gdp, rd, library, urban, town, income = [
        table(inputs[file]) for file in ("population.xls", "age.xls", "gdp.xls", "rd.xls",
        "library.xls", "A0101a.xls", "A0101b.xls", "nbs_income.xls")
    ]
    education = schooling(inputs["census_education.html"])
    records = {}
    for code, name in PROVINCES.items():
        records[code + "0000"] = dict(
            population=round(population[name][4]),
            gdp=round(gdp[name][1] * 100_000_000),
            food=round(gdp[name][2] * 100_000_000),
            production=round(gdp[name][3] * 100_000_000),
            science=round(rd[name][2] * 10_000),
            culture=round(library[name][1]),
            avg_education_years=education[name],
            urbanization_rate=(urban[name][4] + town[name][4]) / population[name][4],
            elderly_65_pct=age[name][4] / age[name][1],
            income_per_capita_cny=round(income[name][1], 2),
        )
    totals = compact(inputs["totals.html"].decode("utf-8"))
    for code, label in [("710000", r"台湾地区人口\[5\]"), ("810000", r"香港特别行政区人口\[3\]"),
                        ("820000", r"澳门特别行政区人口\[4\]")]:
        records[code] = dict(population=int(re.search(label + r"为(\d+)人", totals)[1]))
    lenses = []
    for key, zh, hant, en, unit, fmt, ramp, source, note, note_hant, note_en in INDICATORS:
        count = sum(key in row for row in records.values())
        coverage = f" {count}/{len(records)}"
        lenses.append(dict(id="province_" + key, indicator=key, admin_level="province", year="2020",
                           group="province_statistics", name="省级 · " + zh,
                           name_i18n=localized("省级 · " + zh, "省級 · " + hant, "Provincial · " + en),
                           unit=unit, format=fmt, ramp=ramp.split(), scale="linear",
                           higher_is="neutral", source=sources[source]["id"], description=note,
                           note=note, note_i18n=localized(
                               note + f" 按省级统计着色，覆盖{coverage} 个单位。",
                               note_hant + f" 按省級統計著色，涵蓋{coverage} 個單位。",
                               note_en + f" Province-level totals or rates. Coverage:{coverage} units."),
                           coverage=dict(available=count, total=len(records))))
    group = dict(id="province_statistics", name="省级统计",
                 name_i18n=localized("省级统计", "省級統計", "Provincial statistics"))
    return dict(records=records, sources=sources, group=group, lenses=lenses)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_directory", type=Path)
    data = build(parser.parse_args().input_directory)
    (ROOT / "atlas" / "province-statistics.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n",
        encoding="utf-8", newline="\n",
    )
