/**
 * 世界投影与地理信息处理
 * Albers 等面积圆锥投影 + MapProjection 坐标转换
 */

const EARTH_KM = 6371.0088;

export class MapProjection {
  /**
   * @param {Object} projection - world.projection 契约对象
   *   { type, lon0, lat1, lat2, lat0, min_x, max_y, margin }
   */
  constructor(projection, gridSpec) {
    this.type = projection.type;
    this.lon0 = projection.lon0;
    this.lat1 = projection.lat1;
    this.lat2 = projection.lat2;
    this.lat0 = projection.lat0;
    this.min_x = projection.min_x;
    this.max_y = projection.max_y;
    this.margin = projection.margin;

    this.width = gridSpec.cols * gridSpec.rows; // 占位，实际由 canvas 决定
    this.height = gridSpec.cols * gridSpec.rows;

    // 预计算 Albers 参数
    this.initAlbers();
  }

  /**
   * 初始化 Albers 等面积圆锥投影参数
   */
  initAlbers() {
    const DEG2RAD = Math.PI / 180;
    const RAD2DEG = 180 / Math.PI;

    const lon0 = this.lon0 * DEG2RAD;
    const lat1 = this.lat1 * DEG2RAD;
    const lat2 = this.lat2 * DEG2RAD;
    const lat0 = this.lat0 * DEG2RAD;

    // Albers 参数计算
    const sinLat1 = Math.sin(lat1);
    const sinLat2 = Math.sin(lat2);
    const cosLat1 = Math.cos(lat1);
    const cosLat2 = Math.cos(lat2);

    // n = (sin(lat1) + sin(lat2)) / 2
    this.n = (sinLat1 + sinLat2) / 2;

    // C = cos²(lat1) + 2n × sin(lat1)
    this.C = cosLat1 * cosLat1 + 2 * this.n * sinLat1;

    // ρ0 = sqrt(C - 2n × sin(lat0)) / n
    this.rho0 = EARTH_KM * Math.sqrt(this.C - 2 * this.n * Math.sin(lat0)) / this.n;

    this.lon0_rad = lon0;
    this.DEG2RAD = DEG2RAD;
    this.RAD2DEG = RAD2DEG;
  }

  /**
   * 经纬度 (lon, lat) -> Albers 投影坐标 (x, y)
   */
  projectLonLat(lon, lat) {
    const lon_rad = lon * this.DEG2RAD;
    const lat_rad = lat * this.DEG2RAD;

    // ρ = sqrt(C - 2n × sin(lat)) / n
    const rho = EARTH_KM * Math.sqrt(this.C - 2 * this.n * Math.sin(lat_rad)) / this.n;

    // θ = n × (lon - lon0)
    const theta = this.n * (lon_rad - this.lon0_rad);

    // x = ρ × sin(θ)
    // y = ρ0 - ρ × cos(θ)
    const x = rho * Math.sin(theta);
    const y = this.rho0 - rho * Math.cos(theta);

    return { x, y };
  }

  /**
   * Albers 投影坐标 -> 地图坐标 (左上角 (0,0)，y 向下)
   * 用于屏幕绘制
   */
  projectToMapKm(lon, lat) {
    const { x, y } = this.projectLonLat(lon, lat);

    // 转换为 map km 坐标：x_map = x - min_x + margin, y_map = max_y - y + margin
    const x_map = x - this.min_x + this.margin;
    const y_map = this.max_y - y + this.margin;

    return { x_map, y_map };
  }

  /**
   * 反投影：map km 坐标 -> 经纬度
   * （高精度，用于交互反查）
   */
  unprojectMapKm(x_map, y_map) {
    // 反向转换回 Albers 坐标
    const x = x_map - this.margin + this.min_x;
    const y = this.max_y - (y_map - this.margin);

    // 反 Albers 投影
    const rho = Math.sqrt(x * x + (this.rho0 - y) * (this.rho0 - y));
    const theta = Math.atan2(x, this.rho0 - y);

    // lat = arcsin((C - (ρ × n)²) / (2n))
    const lat_rad = Math.asin((this.C - (rho * this.n / EARTH_KM) ** 2) / (2 * this.n));

    // lon = lon0 + θ / n
    const lon_rad = this.lon0_rad + theta / this.n;

    return {
      lon: lon_rad * this.RAD2DEG,
      lat: lat_rad * this.RAD2DEG
    };
  }
}

/**
 * 世界数据管理与 Lens 应用
 */
export class World {
  constructor(worldData, hexGrid, projection) {
    this.world = worldData;
    this.hexGrid = hexGrid;
    this.projection = projection;

    // 缓存地形色与 lens 应用结果
    this.terrainColors = null;
    this.currentLens = null;
    this.lensedColors = null;
  }

  /**
   * 获取地形色（按高程梯度青绿系）
   */
  getTerrainColor(cell) {
    if (!this.world.elev || cell < 0 || cell >= this.world.elev.length) {
      return '#2d7a4f'; // 默认青绿
    }

    if (!this.terrainColors) {
      const table = this.world.tables?.cover || [];
      const colors = table.map(c => parseInt(c.color.slice(1), 16));
      this.terrainColors = this.world.elev.map((height, i) => {
        const rgb = colors[this.world.cover?.[i]] ?? 0x4a9d6f;
        // Northwest illumination from the measured elevations of adjacent cells.
        const {row,col} = this.hexGrid.centerRaw(i);
        const nw = i - this.hexGrid.cols - (1 - (row & 1));
        const slope = col > 0 && row > 0 && Number.isFinite(this.world.elev[nw]) && height != null
          ? Math.max(-0.18, Math.min(0.18, (height - this.world.elev[nw]) / 4600)) : 0;
        const high = height == null ? 0 : Math.min(0.28, Math.max(0, height - 1400) / 15000);
        const channels = [16,8,0].map((shift,k) => Math.round(((rgb >> shift & 255) * (1-high)
          + [194,190,153][k]*high) * (0.97+slope)));
        return 'rgb(' + channels.join(',') + ')';
      });
    }
    return this.terrainColors[cell];
  }

  /**
   * 应用 Lens 滤镜（动态着色）
   * 支持冻结契约中的全部格式：int, cny, pct, float, minutes, years, category
   */
  applyLens(lensConfig, data) {
    if (!lensConfig) {
      this.currentLens = null;
      this.lensedColors = null;
      return;
    }

    this.currentLens = lensConfig;
    const colors = new Array(data.length).fill(null);

    // 根据 lens.format 类型应用颜色
    const format = lensConfig.format || 'float';
    const values = data;

    // 数值类型：int, cny, pct, float, minutes, years（都映射为线性色阶）
    if (['int', 'cny', 'pct', 'float', 'minutes', 'years'].includes(format)) {
      for (let i = 0; i < values.length; i++) {
        const v = values[i];

        // null 值用深灰色 + 斜纹标记
        if (v === null || !Number.isFinite(v)) {
          colors[i] = null; // 标记为 null，渲染时用 #8b8680 + 斜纹
          continue;
        }

        // 线性插值到 ramp
        const t = lensFraction(lensConfig, v);
        colors[i] = rampColor(lensConfig,t);
      }
    }
    // 分类型：category
    else if (format === 'category') {
      const categories = new Map((lensConfig.categories || []).map(c => [String(c.id), c.color]));
      for (let i = 0; i < data.length; i++) {
        const v = data[i];
        if (v === null) {
          colors[i] = null;
        } else {
          colors[i] = categories.get(String(v)) || '#8b8680';
        }
      }
    }

    this.lensedColors = colors;
  }

  /**
   * 获取格子颜色（考虑 lens 与地形）
   * null 值返回 null，由渲染器用深灰 + 斜纹渲染
   */
  getCellColor(cell) {
    // 优先用 lens 着色
    if (this.lensedColors && cell < this.lensedColors.length) {
      const lensColor = this.lensedColors[cell];
      if (lensColor === null) {
        // Lens 中该格为 null，使用深灰 + 斜纹
        return '#8b8680';
      }
      if (lensColor) {
        return lensColor;
      }
    }

    // 无 lens 或 lens 返回 null，使用地形色
    return this.getTerrainColor(cell);
  }

  /**
   * 检查格子是否为陆地（非水域、非境外）
   */
  isLand(cell) {
    if (!this.world.owner || cell < 0 || cell >= this.world.owner.length) {
      return false;
    }
    const owner = this.world.owner[cell];
    return owner >= 0; // -1 水域, -2 境外
  }

  /**
   * 获取省份名称
   */
  getProvinceName(provinceIdx) {
    if (this.world.provinces && this.world.provinces[provinceIdx]) {
      return this.world.provinces[provinceIdx].name || `Province ${provinceIdx}`;
    }
    return '';
  }

  /**
   * 获取地级市名称
   */
  getPrefectureName(prefectureIdx) {
    if (this.world.prefectures && this.world.prefectures[prefectureIdx]) {
      return this.world.prefectures[prefectureIdx].name || `Prefecture ${prefectureIdx}`;
    }
    return '';
  }
}

export function lensFraction(lens, v) {
  let [a,b] = lens.domain;
  const stops=lens.color_breaks;
  if(stops?.length>1){
    if(v<=a)return 0;
    if(v>=b)return 1;
    const i=stops.findIndex(x=>x>=v);
    return (i-1+(v-stops[i-1])/(stops[i]-stops[i-1]))/(stops.length-1);
  }
  if (lens.scale === 'log' && a > 0 && b > 0) {
    v = Math.log(Math.max(a,v)); a = Math.log(a); b = Math.log(b);
  }
  return b === a ? 0 : Math.min(1,Math.max(0,(v-a)/(b-a)));
}

export default { MapProjection, World };

export function lensValueAt(lens,t){
  const stops=lens.color_breaks||lens.domain, p=t*(stops.length-1);
  if(t<=0)return stops[0];
  if(t>=1)return stops.at(-1);
  const i=Math.floor(p),f=p-i;
  if(lens.scale==='log' && !lens.color_breaks && stops[0]>0)return stops[0]*(stops[1]/stops[0])**t;
  return stops[i]+(stops[i+1]-stops[i])*f;
}

export function rampColor(lens,t){
  const ramp=lens.ramp,p=t*(ramp.length-1),i=Math.floor(p),f=p-i;
  if(!f)return ramp[i];
  const a=parseInt(ramp[i].slice(1),16),b=parseInt(ramp[i+1].slice(1),16);
  return 'rgb('+[16,8,0].map(s=>Math.round((a>>s&255)*(1-f)+(b>>s&255)*f)).join(',')+')';
}

export function rampGradient(lens){
  const stops=lens.format==='category'&&lens.categories?.length?lens.categories.map((c,i,list)=>
    c.color+' '+100*i/list.length+'% '+100*(i+1)/list.length+'%'):lens.ramp;
  return 'linear-gradient(90deg in srgb, '+stops.join(',')+')';
}
