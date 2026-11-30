# 九州风华录 · China.CIV

[Read in English](README.en.md)

九州风华录是一张可以缩放、拖动和切换图层的战棋风互动地图。你可以搜索城市、点开详情，查看历史都市区人口估计和高程，也可以用探索器的表格和散点图比较城市。地图上还能查看公路、铁路、港口、机场、电厂和世界遗产，地震记录在政务顾问中。

**公开版默认打开中国全国图，覆盖 34 个省级单元和 427 个选录城市及城镇。** 图形来自 Natural Earth 的中国视角，包含台湾、香港、澳门、海南及该数据所收录的南海岛屿。页面标明公开地图的来源和审图状态。人口是历史都市区估计，地区生产总值、年龄结构等缺项留空。数据覆盖、海疆范围与许可见 [数据来源](DATA_SOURCES.md)。

[打开地图](https://rizenyoung.github.io/China.CIV/)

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
