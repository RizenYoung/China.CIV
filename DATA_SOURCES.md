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

## 岛礁公告点位 · Maritime source points

[点位数据](atlas/maritime.json)保留公告原印的度、分。浏览器按「度＋分÷60」转为十进制度，再用底图的球面 Albers 投影。全国图和缩略图显示钓鱼岛、黄岩岛与南沙群岛的三个代表标记。放大或搜索可查看更多公告点。黄岩岛使用 2024 年交存声明的「黄岩岛1」领海基点。南沙群岛使用 2024 年公告表第 2 行「西月北岛」作为显示锚点，并收录表中第 3 至 6 行。钓鱼岛及七个附属地名点使用国家海洋局 2012 年 9 月 15 日公布的位置。岛礁统计留空，点位叠加层不改变格网、陆地与行政区归属。 [钓鱼岛标准地名和地理坐标](https://www.diaoyudao.org.cn/node_7217571.htm) · [黄岩岛联合国中文交存文本 M.Z.N.165](https://www.un.org/Depts/los/LEGISLATIONANDTREATIES/PDFFILES/DEPOSIT/ChnMzn165StatementCH.pdf) · [南海岛礁标准名称](https://www.mca.gov.cn/n152/n165/c1662004999980002326/content.html)

The [point file](atlas/maritime.json) preserves the published degrees and decimal minutes. The app converts them to decimal degrees and uses the atlas Albers projection. The overview and minimap show three representative marks, with more points available through search and zoom. Huangyan Dao uses declared baseline point Huangyan Dao 1. For Nansha Qundao, row 2 of the 2024 announcement, Xiyue Beidao, serves as a named display anchor. Rows 3–6 show other source points. Diaoyu Dao and seven affiliated features use the State Oceanic Administration's September 15, 2012 toponym coordinates. The overlay contains point facts, leaves island statistics blank, and preserves the underlying grid and ownership. [Diaoyu toponym coordinates](https://www.diaoyudao.org.cn/node_7217571.htm) · [Huangyan UN deposit](https://www.un.org/Depts/los/LEGISLATIONANDTREATIES/PDFFILES/DEPOSIT/ChnMzn165StatementCH.pdf) · [South China Sea announcement table](https://www.mca.gov.cn/n152/n165/c1662004999980002326/part/20006.jpg)

## 数据与许可 · Data and licenses

- **Natural Earth contributors**, public domain. China worldview, province and neighboring outlines, rivers, lakes, ports, historical civilian airports, selected expressways, railways and populated places are clipped, projected, or aggregated for this atlas. `POP_MAX` is a historical estimate of metropolitan population. Its year and geographical scope vary by record. The point-based population heatmap shows the most populous mapped place of a shared hex. Six-digit city IDs are internal identifiers. [Terms](https://www.naturalearthdata.com/about/terms-of-use/) · [Population methodology](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/)
- **NOAA National Centers for Environmental Information**, U.S. public-domain ETOPO1. Amante and Eakins (2009), *ETOPO1 1 Arc-Minute Global Relief Model*. The atlas averages nine samples per hex and derives relief from their variation. [NOAA](https://www.ncei.noaa.gov/products/etopo-global-relief-model)
- **Karina Winkler, Richard Fuchs, Mark Rounsevell, and Martin Herold**, HILDA+ 2019 land-use states, CC BY 4.0. The atlas samples and aggregates the raster. Grass and shrub share a source class, and wetlands and tree types lack separate source classes. [Dataset](https://doi.org/10.1594/PANGAEA.921846) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **World Resources Institute and partners**, Global Power Plant Database v1.3.0, CC BY 4.0. The atlas selects geolocated plants of at least 500 MW across six fuel types. Figures give reported nameplate capacity for the historical inventory. [WRI](https://github.com/wri/global-power-plant-database) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **UNESCO World Heritage Centre**, WHC001, CC BY-SA 4.0. The adapted records in [atlas/wonders.json](atlas/wonders.json) contain names, inscription years and representative points projected and filtered to the atlas extent. They are distributed under CC BY-SA 4.0. [WHC001](https://data.unesco.org/explore/dataset/whc001/) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- **U.S. Geological Survey and contributing ComCat networks**, historical seismic catalog, with U.S. public-domain USGS content. The atlas includes magnitude 6+ earthquakes dated 1970–2020 in the catalog request extent and covered by the atlas outline. Individual source records are linked. [USGS catalog](https://earthquake.usgs.gov/data/comcat/) · [USGS copyright terms](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits)

公开版使用城市代表格，地级行政区全域边界、同口径 GDP、人口普查年龄结构、专业区、气候常年值与贸易流暂无可发布的完整联接。对应统计保持缺值。本地导入继续支持这些字段与可选图层。

The public edition uses representative city cells. Full prefecture polygons,
comparable GDP, census age profiles, specialized districts, climate normals,
and trade flows are unavailable in this release. The local-data path still
accepts those fields and optional layers.

## 重建 · Rebuild

To rebuild, use Python 3.12, curl, and the packages in
[scripts/requirements.txt](scripts/requirements.txt). The site itself needs
only a static HTTP server.

```sh
python -m pip install -r scripts/requirements.txt
python scripts/build_nationwide.py --fetch
git diff --exit-code -- atlas/
```

The [source manifest](scripts/nationwide-sources.json) pins URLs, file lengths,
and SHA-256 hashes. Downloads stay in the ignored `.atlas-cache/` directory.
You can pass `--cache PATH` to use an existing directory of exact snapshots.
If a provider serves a revised snapshot, the builder reports a digest mismatch.
