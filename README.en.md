# China.CIV · 九州风华录

[简体中文](README.md)

China.CIV is an interactive map drawn in the style of a strategy game. Pan and
zoom, switch map layers, search for a city, and open its details. You can compare
historical metro population estimates, elevation, temperature, precipitation,
vegetated land classes, and historical earthquake counts on heatmaps. Use the
explorer to compare the mapped places in a table and scatter plot. Map layers show roads, railways, ports,
airports, power plants, and World Heritage sites. The interregional layer shows
how four regions supplied one another in 2017. The advisors panel lists spending
by sector and historical earthquakes.

**The public site opens on a nationwide map of China with 34 provincial-level
units and 427 selected cities and towns.** It uses the Natural Earth China
worldview. Provincial heatmaps show 2020 population, regional product, research
spending, libraries, schooling, urbanization, older residents, and income.
City details use historical metro population estimates and leave missing
prefecture statistics blank. Search the published points for Diaoyu Dao and
selected affiliated islands, Huangyan Dao, and Nansha Qundao. [Coverage and sources](DATA_SOURCES.md)

[Open the map](https://rizenyoung.github.io/China.CIV/)

For the original nationwide province and city boundary files, download them
directly from Tianditu. [Download instructions](DATA_SOURCES.md#tianditu-geojson-download)

## Run locally

From the repository root, run the command below and open
[http://127.0.0.1:8000/](http://127.0.0.1:8000/). The browser loads the bundled
data directly. Python is the only tool needed, and there is no build step.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

The [data notes](DATA_SOURCES.md) explain how to rebuild the nationwide atlas.
The fictional test fixture can still be opened locally with `?dataPath=fixtures`.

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
