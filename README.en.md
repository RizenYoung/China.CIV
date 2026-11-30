# China.CIV · 九州风华录

[简体中文](README.md)

China.CIV is an interactive map drawn in the style of a strategy game. Pan and
zoom, switch map layers, search for a city, and open its details. You can compare
population and economic output on heatmaps, then explore the same figures in a
table and scatter plot.

**The public demo currently contains 3 fictional regions, 4 fictional cities,
and 468 hexes.** The terrain, names, population, and output figures are generated
for the demo.

[Open the map](https://rizenyoung.github.io/China.CIV/)

## Run locally

From the repository root, run the command below and open
[http://127.0.0.1:8000/](http://127.0.0.1:8000/). The browser loads the bundled
data directly. Python is the only tool needed, and there is no build step.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

To regenerate the [demo data](sample/atlas.json) with the Python standard
library, run these commands from the same directory.

```sh
python scripts/generate_sample.py
git diff --exit-code -- sample/atlas.json
```

## Load your own data

1. Prepare data that follows the [v1](contracts/cnciv_schema_v1.json) or
   [v2](contracts/cnciv_schema_v2.json) schema. Save each top-level field in its
   own JSON file and record the data sources in `sources.json`.
2. Put `world.json`, `cities.json`, `provinces.json`, `prefectures.json`,
   `nation.json`, `lenses.json`, `resources.json`, and `sources.json` in
   `local-data/`. The optional files are `citizens.json`, `districts.json`,
   `infrastructure.json`, `trade.json`, `wonders.json`, and `disasters.json`.
3. Start the local server above and open the
   [local data view](http://127.0.0.1:8000/?dataPath=local-data). Order each grid
   array by row, with `cols × rows` entries, and match the region and city
   indexes in `world.json`. Use `null` for missing values. Keep the source
   attributions, licenses, and coverage details with your data, and use only
   inputs you have permission to process.

## Credits

China.CIV draws on Andrej Karpathy's open-source usaciv. The MIT notice and
copyright statement cover the upstream code. [Original project](https://karpathy.ai/usaciv/) ·
[Upstream MIT notice](LICENSE-usaciv.txt) · [Rights and sources](NOTICE.md)
