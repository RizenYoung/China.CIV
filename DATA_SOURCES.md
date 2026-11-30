# 全国图的数据来源 · Nationwide atlas sources

## 地图覆盖 · Map coverage

全国视图以 Natural Earth 的 1:10m 中国视角国家图层为外轮廓。用该范围裁剪省级数据，并对台湾、香港和澳门分别归组。渲染保留海岛轮廓，邻国名称来自同一视角。六边形格子半径为 25 km，省际格线和沿边位置存在分辨率差异。中国视角的数据覆盖了所取样的阿克赛钦及藏南点位，仅表示这一公开数据源的画法。钓鱼岛及其附属岛屿与黄岩岛的完整表现、南沙各岛礁以及台岛以东段和完整十段线均未核验。本版无地图审图号，界面未绘制十段线。 [Natural Earth 国家图层](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/) · [自然资源部标准地图服务](https://bzdt.ch.mnr.gov.cn/)

The outer outline comes from Natural Earth's 1:10m China worldview. Province
polygons are clipped to that outline, with Taiwan, Hong Kong, and Macao grouped
separately as provincial-level units. Neighboring labels come from the same
worldview. The 25 km hex grid generalizes internal borders. Complete
representation of the Diaoyu Islands, Scarborough Shoal, and the Spratly
features, as well as the full ten-dash line and the segment east of Taiwan,
remains unverified. The atlas has no official map approval number, and the
ten-dash line is absent. [National map edition](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/)

## 天地图 GeoJSON 下载

本机版核对省、市行政区划所用的原件来自天地图「行政区划可视化」。该网页标注审图号 `GS（2024）0650号`，并注明数据仅供地图可视化使用。 [天地图官网下载页](https://cloudcenter.tianditu.gov.cn/administrativeDivision/)

1. 打开下载页，在「选择地区」选「中国」。
2. 在「下载区域」选「省」，格式选「GeoJSON」，点击「下载数据」。按页面提示登录或注册，下载 `中国_省.geojson`。
3. 将「下载区域」改选「市」，以相同格式下载 `中国_市.geojson`。

## Tianditu GeoJSON download

The original province and city boundaries used to check the local edition come
from Tianditu's Administrative Division Visualization service. That page
displays map approval number `GS(2024)0650` and says the data is for map
visualization only. [Official Tianditu download page](https://cloudcenter.tianditu.gov.cn/administrativeDivision/)

1. Open the download page and select China (中国).
2. Select Province (省) and GeoJSON, then click Download Data (下载数据).
   Sign in or register when prompted and download `中国_省.geojson`.
3. Select City (市) with the same format and download `中国_市.geojson`.

## 岛礁公告点位 · Maritime source points

[点位数据](atlas/maritime.json)保留公告原印的度、分。浏览器按「度＋分÷60」转为十进制度，再用底图的球面 Albers 投影。全国图和缩略图显示钓鱼岛、黄岩岛与南沙群岛的三个代表标记。放大或搜索可查看更多公告点。黄岩岛使用 2024 年交存声明的「黄岩岛1」领海基点。南沙群岛使用 2024 年公告表第 2 行「西月北岛」作为显示锚点，并收录表中第 3 至 6 行。钓鱼岛及七个附属地名点使用国家海洋局 2012 年 9 月 15 日公布的位置。岛礁统计留空，点位叠加层不改变格网、陆地与行政区归属。 [钓鱼岛标准地名和地理坐标](https://www.diaoyudao.org.cn/node_7217571.htm) · [黄岩岛联合国中文交存文本 M.Z.N.165](https://www.un.org/Depts/los/LEGISLATIONANDTREATIES/PDFFILES/DEPOSIT/ChnMzn165StatementCH.pdf) · [南海岛礁标准名称](https://www.mca.gov.cn/n152/n165/c1662004999980002326/content.html)

The [point file](atlas/maritime.json) preserves the published degrees and decimal minutes. The app converts them to decimal degrees and uses the atlas Albers projection. The overview and minimap show three representative marks, with more points available through search and zoom. Huangyan Dao uses declared baseline point Huangyan Dao 1. For Nansha Qundao, row 2 of the 2024 announcement, Xiyue Beidao, serves as a named display anchor. Rows 3–6 show other source points. Diaoyu Dao and seven affiliated features use the State Oceanic Administration's September 15, 2012 toponym coordinates. The overlay leaves island statistics blank and preserves the underlying grid and ownership. [Diaoyu toponym coordinates](https://www.diaoyudao.org.cn/node_7217571.htm) · [Huangyan UN deposit](https://www.un.org/Depts/los/LEGISLATIONANDTREATIES/PDFFILES/DEPOSIT/ChnMzn165StatementCH.pdf) · [South China Sea announcement table](https://www.mca.gov.cn/n152/n165/c1662004999980002326/part/20006.jpg)

放大后可看到黄尾屿的物理陆地轮廓。该轮廓来自含有黄尾屿公告点的唯一 Natural Earth 1:10m 陆地多边形，保持原比例尺，叠加后不改变底图归属。其他公告点保持点符号。 [公开陆地源](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/)

Zooming in reveals the physical land outline for Huangwei Yu. It uses the single Natural Earth 1:10m land polygon containing the official Huangwei Yu point. The outline retains the source scale and leaves ownership unchanged. Other announced points use point symbols. [Natural Earth land](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/)

## 数据与许可 · Data and licenses

- **Natural Earth contributors**, public domain. China worldview, province and neighboring outlines, rivers, lakes, ports, historical civilian airports, selected expressways, railways and populated places are clipped, projected, or aggregated for this atlas. `POP_MAX` is a historical estimate of metropolitan population. Its year and geographical scope vary by record. The point-based population heatmap shows the most populous mapped place of a shared hex. Six-digit city IDs are internal identifiers. [Terms](https://www.naturalearthdata.com/about/terms-of-use/) · [Population methodology](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/)
- **NOAA National Centers for Environmental Information**, U.S. public-domain ETOPO1. Amante and Eakins (2009), *ETOPO1 1 Arc-Minute Global Relief Model*. The atlas averages nine samples per hex and derives relief from their variation. [NOAA](https://www.ncei.noaa.gov/products/etopo-global-relief-model)
- **Karina Winkler, Richard Fuchs, Mark Rounsevell, and Martin Herold**, HILDA+ 2019 land-use states, CC BY 4.0. The atlas samples and aggregates the raster. Grass and shrub share a source class, and wetlands and tree types lack separate source classes. [Dataset](https://doi.org/10.1594/PANGAEA.921846) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **World Resources Institute and partners**, Global Power Plant Database v1.3.0, CC BY 4.0. The atlas selects geolocated plants of at least 500 MW across six fuel types. Figures give reported nameplate capacity for the historical inventory. [WRI](https://github.com/wri/global-power-plant-database) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **UNESCO World Heritage Centre**, WHC001, CC BY-SA 4.0. The adapted records in [atlas/wonders.json](atlas/wonders.json) contain names, inscription years and representative points projected and filtered to the atlas extent. They are distributed under CC BY-SA 4.0. [WHC001](https://data.unesco.org/explore/dataset/whc001/) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- **U.S. Geological Survey and contributing ComCat networks**, historical seismic catalog, with U.S. public-domain USGS content. The atlas includes magnitude 6+ earthquakes dated 1970–2020 in the catalog request extent and covered by the atlas outline. Individual source records are linked. [USGS catalog](https://earthquake.usgs.gov/data/comcat/) · [USGS copyright terms](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits)
- **Dirk Nikolaus Karger and co-authors**, CHELSA v2.1 1981–2010 normals (BIO1 and BIO12), CC0 1.0. Valid 30 arc-second pixels are sampled every 3 km across the public atlas hex, then averaged. Province previews average observed land hexes at equal weight. The original map has different cells and coverage. [EnviDat DOI](https://doi.org/10.16904/envidat.228) · [License metadata](https://api.datacite.org/dois/10.16904/envidat.228)

- **Zheng et al. / CEADs**, China provincial multiregional input-output database, CC BY 4.0. This atlas aggregates the 2017 workbook's domestic intermediate-use matrix into 12 directed flows between four regions. The workbook covers 31 provincial-level units and 42 sectors. Arrows represent modelled spending in current CNY, with services included and imports, final demand and within-region transactions excluded. [Dataset](https://doi.org/10.5281/zenodo.5079345) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

- **国家统计局**第七次全国人口普查及《中国统计年鉴 2021》。省级热力图按行政代码关联 2020 年数值，每个省级单元的统计量在所辖公开底图格中统一显示。人口覆盖 34 个单元，七项经济和社会指标覆盖内地 31 个单元。公开数据仅收录核验后的统计数值。[原始表与摘要](scripts/province-statistics-sources.json)

公开版使用城市代表格。地级行政区全域边界、地级 GDP、地级人口普查年龄结构与专业区仍缺完整联接。相应地级统计保持缺值。本地导入继续支持这些字段与可选图层。

The public edition uses representative city cells. Full prefecture polygons,
prefecture-level GDP and age profiles, and specialized districts
are unavailable in this release. The local-data path still
accepts those fields and optional layers.

## 本地 M2 视角对照 · Local M2 lens coverage

| 本地 M2 字段 | 公开版覆盖 · Public coverage |
| --- | --- |
| `population` | Natural Earth 历史都市区估计；城市代表格 · Historical metro estimates at place cells |
| `gdp` | 缺地区生产总值的可再分发同口径联接 · No verified reusable city GDP join |
| `growth` | 缺同一边界口径的可再分发城市时间序列 · No reusable same-boundary city time series |
| `science` | 缺可再分发的城市研发支出同口径表 · No verified reusable city R&D spending series |
| `culture` | 缺可再分发的城市公共图书馆同口径表 · No verified reusable city public-library series |
| `avg_education_years` | 缺同口径地级教育年限 · Missing comparable prefecture-level schooling years |
| `urbanization_rate` | 缺同口径地级城镇人口与分母 · Missing comparable prefecture-level urban population and denominator |
| `elderly_65_pct` | 缺同口径地级人口年龄分组 · Missing comparable prefecture-level age groups |
| `income_per_capita_cny` | 缺可再分发且跨区可比的人均收入表 · No verified reusable and comparable local income tables |
| `annual_temp_c` | CHELSA 陆地格均值 · CHELSA land-hex average |
| `annual_precip_mm` | CHELSA 陆地格均值 · CHELSA land-hex average |
| `earthquake_events` | USGS 查询框内陆地格计数，按格查询范围留空 · USGS catalog count per land hex, blank outside query coverage |
| `province_population` | 34/34，七普 A0101 与公报第二号 · Census A0101 and bulletin no. 2 |
| `province_gdp` | 31/34，年鉴 3-9 · Yearbook table 3-9 |
| `province_science` | 31/34，年鉴 20-7 · Yearbook table 20-7 |
| `province_culture` | 31/34，年鉴 23-27 · Yearbook table 23-27 |
| `province_avg_education_years` | 31/34，七普公报第六号表 2 · Census bulletin no. 6, table 2 |
| `province_urbanization_rate` | 31/34，七普 A0101、A0101a、A0101b · Census A0101, A0101a and A0101b |
| `province_elderly_65_pct` | 31/34，七普 A0302 · Census A0302 |
| `province_income_per_capita_cny` | 31/34，年鉴 6-19 · Yearbook table 6-19 |
| `vegetation_proxy` | HILDA+ 2019 植被类样点占比 · Share of valid HILDA+ 2019 samples in vegetated classes |

The public atlas additionally provides `elevation` from ETOPO1. Its vegetation
and earthquake counts are grid-level measures with different source or
aggregation from the local M2 edition. Blank values reflect unavailable data.

## 重建 · Rebuild

To rebuild, use Python 3.12, curl, and the packages in
[scripts/requirements.txt](scripts/requirements.txt). The site itself needs
only a static HTTP server.

```sh
python -m pip install -r scripts/requirements.txt
python scripts/build_nationwide.py --fetch
python scripts/build_maritime_land.py
python scripts/build_trade.py "/path/to/MRIO2017_42+CEADS.xlsx"
python scripts/build_province_statistics.py "/path/to/nbs-tables"
git diff --exit-code -- atlas/
```

Download the 2017 workbook from the [CEADs archive](https://doi.org/10.5281/zenodo.5079345).
The trade builder checks its SHA-256 before reading the matrix.
For provincial statistics, download the files listed in the
[NBS source manifest](scripts/province-statistics-sources.json) using the listed
local filenames. The builder verifies each download before extracting values.

The [source manifest](scripts/nationwide-sources.json) pins URLs, file lengths,
and SHA-256 hashes. Downloads stay in the ignored `.atlas-cache/` directory.
You can pass `--cache PATH` to use an existing directory of exact snapshots.
If a provider serves a revised snapshot, the builder reports a digest mismatch.
