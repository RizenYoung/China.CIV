/**
 * 数据加载器。默认读取随站点分发的全国图，也支持示例和自备数据。
 */

export class DataLoader {
  constructor() {
    this.data = null;
    this.isPublicAtlas = document.documentElement.dataset.defaultSource === 'atlas' &&
      !new URLSearchParams(location.search).has('dataPath');
    this.isDevMode = !this.isPublicAtlas && this.detectDevMode();
    this.dataPath = this.getDataPath();
  }

  /**
   * 检测开发模式
   * - URL 参数 ?dataPath=fixtures
   * - localStorage.getItem('dev_mode') === 'true'
   * - 本地开发时推荐使用 ?dataPath=fixtures
   */
  detectDevMode() {
    const params = new URLSearchParams(location.search);
    if (params.has('dataPath')) {
      return params.get('dataPath') === 'fixtures';
    }
    if (globalThis.document?.documentElement?.dataset?.defaultSource === 'sample') return true;
    if (globalThis.document?.documentElement?.dataset?.defaultSource === 'm2') return false;
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('dev_mode') === 'true';
    }
    return false;
  }

  /**
   * 获取数据路径
   */
  getDataPath() {
    const params = new URLSearchParams(location.search);
    if (params.has('dataPath')) {
      const path = params.get('dataPath');
      if (path === 'm2') return './data-m2';
      if (path === 'fixtures') return './data';
      return path.startsWith('./') ? path : `./${path}`;
    }
    if (globalThis.document?.documentElement?.dataset?.defaultSource === 'm2') return './data-m2';
    return './data';
  }

  /**
   * 主加载函数
   */
  async load() {
    if (this.isPublicAtlas) return this.loadAtlas();
    console.log(`[DataLoader] Loading in ${this.isDevMode ? 'DEV' : 'PROD'} mode from: ${this.dataPath}`);

    if (this.isDevMode) {
      return await this.loadFixtures();
    } else {
      return await this.loadProduction();
    }
  }

  async loadAtlas() {
    const files = ['atlas', 'wonders', 'maritime', 'maritime-land', 'trade', 'province-statistics'];
    const [atlas, wonders, maritime, maritimeLand, trade, statistics] = await Promise.all(files.map(async name => {
      const response = await fetch(`./atlas/${name}.json`);
      if (!response.ok) throw new Error(`Atlas file ${name}: HTTP ${response.status}`);
      return response.json();
    }));
    for (const province of atlas.provinces) {
      const row = statistics.records[province.code];
      if (!row) continue;
      const {food, production, science, culture, gdp, ...indicators} = row;
      Object.assign(province, indicators, {
        gdp: gdp ?? null,
        gdp_year: gdp == null ? null : 2020,
        yields: {...province.yields, food: food ?? null, production: production ?? null,
          science: science ?? null, culture: culture ?? null, gold: gdp ?? null},
      });
    }
    atlas.lenses.groups.push(statistics.group);
    for (const lens of statistics.lenses) {
      const byProvince = atlas.world.provinces.map(p => statistics.records[p.code]?.[lens.indicator] ?? null);
      const observed = byProvince.filter(Number.isFinite).sort((a, b) => a - b);
      const quantiles = [0, .1, .25, .5, .75, .9, 1].map(q => {
        const n = q * (observed.length - 1);
        const lo = Math.floor(n);
        return observed[lo] + (observed[Math.ceil(n)] - observed[lo]) * (n - lo);
      });
      atlas.lenses.lenses.push({...lens, domain: [observed[0], observed.at(-1)],
        color_breaks: [...new Set(quantiles)], values: atlas.world.owner.map(i => byProvince[i] ?? null)});
    }
    this.data = { ...atlas, wonders, maritime, maritimeLand, citizens: null, districts: null, trade,
      sources: [...atlas.sources, trade.source, ...statistics.sources] };
    return this.data;
  }

  /**
   * 生产模式：从 ./data/ 目录异步加载多个 JSON 文件
   */
  async loadProduction() {
    const requiredFiles = [
      'world.json',
      'cities.json',
      'provinces.json',
      'prefectures.json',
      'nation.json',
      'lenses.json',
      'resources.json',
      'sources.json'
    ];

    const optionalFiles = [
      'citizens.json',
      'districts.json',
      'infrastructure.json',
      'trade.json',
      'wonders.json',
      'disasters.json'
    ];

    const data = {};
    const errors = [];

    // 加载必载文件
    for (const file of requiredFiles) {
      try {
        const response = await fetch(`${this.dataPath}/${file}`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        data[file.replace('.json', '')] = await response.json();
        console.log(`[DataLoader] ✓ Loaded ${file}`);
      } catch (err) {
        const msg = `Failed to load ${file}: ${err.message}`;
        errors.push(msg);
        console.error(`[DataLoader] ✗ ${msg}`);
      }
    }

    // 加载可选文件（404 时静默降级为 null）
    for (const file of optionalFiles) {
      try {
        const response = await fetch(`${this.dataPath}/${file}`);
        if (response.ok) {
          data[file.replace('.json', '')] = await response.json();
          console.log(`[DataLoader] ✓ Loaded ${file}`);
        } else {
          console.log(`[DataLoader] ⊘ Skipped ${file} (HTTP ${response.status})`);
          data[file.replace('.json', '')] = null;
        }
      } catch (err) {
        console.log(`[DataLoader] ⊘ Skipped ${file}: ${err.message}`);
        data[file.replace('.json', '')] = null;
      }
    }

    if (errors.length > 0) {
      throw new Error(`Failed to load required data files:\n${errors.join('\n')}`);
    }

    this.data = data;
    return data;
  }

  /**
   * 从站点目录加载并解包公开示例。
   */
  async loadFixtures() {
    const response = await fetch('./sample/atlas.json');
    if (!response.ok) throw new Error(`Failed to load sample: HTTP ${response.status}`);
    const fixtureData = await response.json();
    if (!fixtureData) throw new Error('Sample data is empty');

    // 解包 fixture 单 JSON 为标准多文件格式
    const data = {
      world: fixtureData.world || null,
      cities: fixtureData.cities || [],
      provinces: fixtureData.provinces || [],
      prefectures: fixtureData.prefectures || null,
      nation: fixtureData.nation || null,
      lenses: fixtureData.lenses || null,
      resources: fixtureData.resources || null,
      sources: fixtureData.sources || [],
      citizens: fixtureData.citizens || null,
      districts: fixtureData.districts || null,
      infrastructure: fixtureData.infrastructure || null,
      trade: fixtureData.trade || null,
      wonders: fixtureData.wonders || null,
      disasters: fixtureData.disasters || null
    };

    // 验证必载字段
    const requiredFields = ['world', 'cities', 'provinces', 'nation', 'lenses', 'resources'];
    const missing = requiredFields.filter(f => !data[f]);
    if (missing.length > 0) {
      throw new Error(`Fixture missing required fields: ${missing.join(', ')}`);
    }

    this.data = data;
    console.log(`[DataLoader] ✓ Fixture unpacked and validated`);
    return data;
  }

  /**
   * 获取已加载的数据
   */
  getData() {
    if (!this.data) {
      throw new Error('Data not loaded yet. Call load() first.');
    }
    return this.data;
  }

  /**
   * 获取特定数据集
   */
  get(key) {
    if (!this.data) {
      throw new Error('Data not loaded yet.');
    }
    const value = this.data[key];
    if (value === null || value === undefined) {
      console.warn(`[DataLoader] Requested key "${key}" is null or undefined`);
    }
    return value;
  }

  async loadFile(name) {
    if (!/^[a-z][a-z0-9_-]*$/i.test(name)) throw new TypeError('Invalid data file name');
    if (this.data?.[name] !== undefined) return this.data[name];
    const response = await fetch(`${this.dataPath}/${name}.json`);
    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error(`Failed to load ${name}.json: HTTP ${response.status}`);
    }
    const value = await response.json();
    if (this.data) this.data[name] = value;
    return value;
  }

  /**
   * 验证数据完整性（基础检查）
   */
  validate() {
    if (!this.data) {
      return { valid: false, errors: ['Data not loaded'] };
    }

    const errors = [];
    const data = this.data;

    // 检查必载字段
    if (!data.world || !data.world.grid) {
      errors.push('Missing world.grid');
    }

    if (!Array.isArray(data.cities) || data.cities.length === 0) {
      errors.push('cities array is empty or missing');
    }

    if (!Array.isArray(data.provinces)) {
      errors.push('provinces is not an array');
    }

    if (!data.nation || !Array.isArray(data.nation.yields)) {
      errors.push('nation.yields is missing or not an array');
    }

    if (!data.lenses || !Array.isArray(data.lenses.lenses)) {
      errors.push('lenses.lenses is missing or not an array');
    }

    // 检查数组长度匹配（world.owner 与 provinces 长度）
    const totalCells = data.world.grid.cols * data.world.grid.rows;
    if (data.world.owner && data.world.owner.length !== totalCells) {
      errors.push(
        `world.owner length (${data.world.owner.length}) ` +
        `does not match grid size (${totalCells})`
      );
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: []
    };
  }

  /**
   * 生成调试报告
   */
  getDebugReport() {
    if (!this.data) {
      return 'Data not loaded';
    }

    const data = this.data;
    const report = [
      `Mode: ${this.isDevMode ? 'DEV (fixtures)' : 'PROD'}`,
      `Data Path: ${this.dataPath}`,
      ``,
      `Grid: ${data.world.grid.cols} × ${data.world.grid.rows} = ${data.world.grid.cols * data.world.grid.rows} cells`,
      `Projection: ${data.world.projection.type} (lon0=${data.world.projection.lon0}°)`,
      `Canvas size: ${data.world.width} × ${data.world.height} km`,
      ``,
      `Cities: ${data.cities.length}`,
      `Provinces: ${data.provinces.length}`,
      `Lenses: ${data.lenses?.lenses?.length || 0}`,
      `Resources: ${data.resources?.items?.length || 0}`,
      ``,
      `Optional data loaded:`,
      `  - citizens: ${data.citizens ? '✓' : '✗'}`,
      `  - districts: ${data.districts ? '✓' : '✗'}`,
      `  - infrastructure: ${data.infrastructure ? '✓' : '✗'}`,
      `  - trade: ${data.trade ? '✓' : '✗'}`,
      `  - wonders: ${data.wonders ? '✓' : '✗'}`,
      ``,
      `Sources: ${data.sources.length} sources documented`
    ];

    return report.join('\n');
  }
}

// 导出单例实例（全局使用）
export const dataLoader = new DataLoader();

/**
 * 便捷函数：加载并返回数据
 */
export async function loadData() {
  try {
    const data = await dataLoader.load();

    // 验证数据
    const validation = dataLoader.validate();
    if (!validation.valid) {
      console.warn('[DataLoader] Validation warnings:', validation.errors);
    }

    // 输出调试报告
    if (new URLSearchParams(location.search).has('debug')) {
      console.log('[DataLoader] Debug Report:\n' + dataLoader.getDebugReport());
    }

    return data;
  } catch (error) {
    console.error('[DataLoader] Failed to load data:', error);
    throw error;
  }
}
