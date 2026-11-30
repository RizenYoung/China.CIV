/**
 * 六边形网格数学模块
 * Pointy-top odd-r 布局，严格对齐原版 usaciv hex.js
 * 参考：reference/usaciv-source/usaciv/web/js/hex.js
 */

export class HexGrid {
  constructor(cols, rows, radius = 25) {
    this.cols = cols;
    this.rows = rows;
    this.radius = radius;
    this.totalCells = cols * rows;

    // 预计算常数
    this.SQRT3 = Math.sqrt(3);
    this.W = this.SQRT3 * radius;
    this.H = 1.5 * radius;

    // Pointy-top odd-r 邻接偏移表（origin: row parity）
    // 偶数行 (row & 1 == 0): 0=E, 1=SE, 2=SW, 3=W, 4=NW, 5=NE
    // 奇数行 (row & 1 == 1): 0=E, 1=SE, 2=SW, 3=W, 4=NW, 5=NE
    this.NEIGHBOURS = [
      [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], // even rows
      [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]   // odd rows
    ];
  }

  /**
   * 六边形中心坐标（单位：km）
   * Pointy-top odd-r:
   *   x = sqrt(3) * R * (col + 0.5 * (row & 1))
   *   y = 1.5 * R * row
   */
  center(cell) {
    if (cell < 0 || cell >= this.totalCells) {
      throw new Error(`Cell ${cell} out of bounds [0, ${this.totalCells})`);
    }

    const row = Math.floor(cell / this.cols);
    const col = cell % this.cols;

    const x = this.W * (col + 0.5 * (row & 1));
    const y = this.H * row;

    return { x, y, row, col };
  }

  /**
   * 反向定位：(x, y) -> cell
   * 严格对齐 usaciv hex.js 的立方坐标转换与舍入修正
   */
  cellAt(x, y) {
    // 转立方坐标 (q, r, s)，其中 s = -q - r
    // q = (sqrt(3)/3 * x - y/3) / R
    // r = (2/3 * y) / R
    const q = ((this.SQRT3 / 3) * x - y / 3) / this.radius;
    const r = ((2 / 3) * y) / this.radius;

    // 舍入到最近整数
    let rq = Math.round(q);
    let rz = Math.round(r);
    const ry = Math.round(-q - r);

    // 修正舍入误差（确保 q + r + s = 0）
    const dx = Math.abs(rq - q);
    const dy = Math.abs(ry - (-q - r));
    const dz = Math.abs(rz - r);

    if (dx > dy && dx > dz) {
      rq = -ry - rz;
    } else if (dy <= dz) {
      rz = -rq - ry;
    }

    // 转回 odd-r 坐标
    const row = rz;
    const col = rq + ((row - (row & 1)) >> 1);

    // 边界检查
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) {
      return -1; // 越界
    }

    return row * this.cols + col;
  }

  /**
   * 6 个相邻格子（严格对齐原版）
   */
  neighbors(cell) {
    if (cell < 0 || cell >= this.totalCells) {
      return [];
    }

    const col = cell % this.cols;
    const row = Math.floor(cell / this.cols);
    const rowParity = row & 1; // 0=even, 1=odd

    const result = [];
    for (const [dc, dr] of this.NEIGHBOURS[rowParity]) {
      const nc = col + dc;
      const nr = row + dr;

      if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows) {
        result.push(nr * this.cols + nc);
      }
    }

    return result;
  }

  /**
   * 距离（格子步数）
   */
  distance(cellA, cellB) {
    const { row: r1, col: c1 } = this.centerRaw(cellA);
    const { row: r2, col: c2 } = this.centerRaw(cellB);

    // 转立方坐标
    const q1 = c1 - ((r1 - (r1 & 1)) >> 1);
    const r_a = r1;
    const q2 = c2 - ((r2 - (r2 & 1)) >> 1);
    const r_b = r2;

    return (Math.abs(q1 - q2) + Math.abs(r_a - r_b) + Math.abs(-q1 - r_a + q2 + r_b)) / 2;
  }

  /**
   * 视线内所有格子（线段光栅化）
   */
  line(cellFrom, cellTo) {
    const { x: x1, y: y1 } = this.center(cellFrom);
    const { x: x2, y: y2 } = this.center(cellTo);

    const distance = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
    const steps = Math.ceil(distance / this.radius);

    const result = [cellFrom];
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      const cell = this.cellAt(x, y);

      if (cell >= 0 && cell !== result[result.length - 1]) {
        result.push(cell);
      }
    }

    return result;
  }

  /**
   * 范围内所有格子（距离 <= radius）
   */
  range(centerCell, radius) {
    if (radius < 0) return [];
    if (radius === 0) return [centerCell];

    const result = new Set([centerCell]);
    const queue = [centerCell];
    const visited = new Set([centerCell]);

    for (const cell of queue) {
      for (const neighbor of this.neighbors(cell)) {
        if (!visited.has(neighbor) && this.distance(centerCell, neighbor) <= radius) {
          result.add(neighbor);
          queue.push(neighbor);
          visited.add(neighbor);
        }
      }
    }

    return Array.from(result).sort((a, b) => a - b);
  }

  /**
   * 内部方法：获取行列（不带中心坐标）
   */
  centerRaw(cell) {
    const row = Math.floor(cell / this.cols);
    const col = cell % this.cols;
    return { row, col };
  }
}

export default HexGrid;

