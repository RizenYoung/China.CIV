# 九州风华录 · China.CIV

[Read in English](README.en.md)

九州风华录是一张可以缩放、拖动和切换图层的战棋风互动地图。你可以搜索城市、点开详情，用热力图查看历史都市区人口估计、高程、年均气温、年降水量、植被类样点占比和历史地震记录数。探索器提供城市表格与散点图，地图还可叠加交通设施、电厂、世界遗产和岛礁公告点位。打开区际图层可查看四大地区间的投入流向，顾问面板提供分行业金额。

**公开版默认打开中国全国图，覆盖 34 个省级单元和 427 个选录城市及城镇。** 底图来自 Natural Earth 的中国视角。省级热力图可查看 2020 年人口、地区生产总值、研发、图书馆、教育、城镇化、老龄化和收入。城市详情仍使用历史都市区人口估计，缺失的地级统计留空。可搜索钓鱼岛及已收录附属岛屿、黄岩岛与南沙群岛的公告点位。 [数据覆盖与来源](DATA_SOURCES.md)

[打开地图](https://rizenyoung.github.io/China.CIV/)

需要天地图的全国省、市行政区划原件，可到官网自行下载。 [下载步骤](DATA_SOURCES.md#天地图-geojson-下载)

## 本地打开

在仓库根目录运行以下命令，再打开 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)。浏览器直接加载随仓库分发的全国图，无需安装库或构建前端。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

重建全国图的命令与依赖见 [数据来源](DATA_SOURCES.md)。原虚构样本仍可通过本地 `?dataPath=fixtures` 打开。

## 使用自备数据

1. 在本机准备符合 [v1 契约](contracts/cnciv_schema_v1.json) 或 [v2 契约](contracts/cnciv_schema_v2.json) 的数据。按契约顶层属性拆分为 JSON 文件，用于说明与署名的记录放在 `sources.json`。
2. 将 `world.json`、`cities.json`、`provinces.json`、`prefectures.json`、`nation.json`、`lenses.json`、`resources.json` 和 `sources.json` 放在仓库根目录的 `local-data/` 下。可选的 `citizens.json`、`districts.json`、`infrastructure.json`、`trade.json`、`wonders.json` 和 `disasters.json` 也放在该目录。省略可选文件时会得到预期的 HTTP 404。
3. 启动上述仅限本机访问的服务器，打开 [自备数据入口](http://127.0.0.1:8000/?dataPath=local-data)。格子数组按行排序，长度为 `cols × rows`，省区与城市索引和 `world.json` 中的顺序一致。缺失指标用 `null`，来源记录保留各数据集的署名、许可与口径。仅使用你有权处理的输入。

## 致谢

九州风华录参考了 Andrej Karpathy 的开源项目 usaciv，并向他的原作致敬。随仓库保留上游 MIT 许可证和版权声明。代码和数据的权利范围见 [NOTICE.md](NOTICE.md)。[usaciv 原项目](https://karpathy.ai/usaciv/) · [上游 MIT 许可证](LICENSE-usaciv.txt)
