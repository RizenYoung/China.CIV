# 九州风华录 · China.CIV

[Read in English](README.en.md)

九州风华录是一张可以缩放、拖动和切换图层的战棋风互动地图。你可以搜索城市、点开详情，在人口与产值热力图之间切换，也可以用探索器的表格和散点图比较城市。

**仓库里的公开示例包含 3 个虚构地区、4 座虚构城市和 468 个六边形格子。** 地形、地名、人口和产值均由代码生成，只用于演示地图操作。

[打开地图](https://rizenyoung.github.io/China.CIV/)

## 本地打开

在仓库根目录运行以下命令，再打开 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)。浏览器直接加载随仓库分发的示例，无需安装库或构建前端。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

从仓库根目录运行以下命令，可以用 Python 标准库重建 [示例数据](sample/atlas.json)。生成过程不读取外部数据。

```sh
python scripts/generate_sample.py
git diff --exit-code -- sample/atlas.json
```

## 使用自备数据

1. 在本机准备符合 [v1 契约](contracts/cnciv_schema_v1.json) 或 [v2 契约](contracts/cnciv_schema_v2.json) 的数据。按契约顶层属性拆分为 JSON 文件，用于说明与署名的记录放在 `sources.json`。
2. 将 `world.json`、`cities.json`、`provinces.json`、`prefectures.json`、`nation.json`、`lenses.json`、`resources.json` 和 `sources.json` 放在仓库根目录的 `local-data/` 下。可选的 `citizens.json`、`districts.json`、`infrastructure.json`、`trade.json`、`wonders.json` 和 `disasters.json` 也放在该目录。省略可选文件时会得到预期的 HTTP 404。
3. 启动上述仅限本机访问的服务器，打开 [自备数据入口](http://127.0.0.1:8000/?dataPath=local-data)。格子数组按行排序，长度为 `cols × rows`，省区与城市索引和 `world.json` 中的顺序一致。缺失指标用 `null`，来源记录保留各数据集的署名、许可与口径。仅使用你有权处理的输入。

## 致谢

九州风华录参考了 Andrej Karpathy 的开源项目 usaciv，并向他的原作致敬。随仓库保留上游 MIT 许可证和版权声明。代码与示例数据的权利范围见 [NOTICE.md](NOTICE.md)。[usaciv 原项目](https://karpathy.ai/usaciv/) · [上游 MIT 许可证](LICENSE-usaciv.txt)
