export class Minimap {
  constructor(app) {
    this.app = app;
    this.canvas = document.querySelector('#minimap');
    this.box = document.querySelector('#minimap-wrap');
    this.collapsed = false;
    this.width = 210;
    this.height = Math.round(this.width * app.data.world.height / app.data.world.width);
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.base = document.createElement('canvas');
    this.base.width = this.width;
    this.base.height = this.height;
    this.canvas.style.aspectRatio = `${this.width} / ${this.height}`;
    this.rebuild();
    let dragging = false;
    const jump = event => {
      const rect = this.canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width * app.data.world.width;
      const y = (event.clientY - rect.top) / rect.height * app.data.world.height;
      app.camera.centerOn(x, y);
      app.draw();
    };
    this.canvas.onpointerdown = event => { dragging = true; this.canvas.setPointerCapture(event.pointerId); jump(event); };
    this.canvas.onpointermove = event => { if (dragging) jump(event); };
    this.canvas.onpointerup = this.canvas.onpointercancel = () => { dragging = false; };
    document.querySelector('#btn-minimap').onclick = () => {
      this.collapsed = !this.collapsed;
      this.box.classList.toggle('collapsed', this.collapsed);
      document.querySelector('#btn-minimap').setAttribute('aria-expanded', String(!this.collapsed));
    };
  }

  rebuild() {
    const { data, hexGrid, world } = this.app;
    const ctx = this.base.getContext('2d');
    const sx = this.width / data.world.width;
    const sy = this.height / data.world.height;
    ctx.fillStyle = '#183a48';
    ctx.fillRect(0, 0, this.width, this.height);
    const tile=document.createElement('canvas');tile.width=tile.height=4;
    const ink=tile.getContext('2d');
    ink.fillStyle='#505658';ink.fillRect(0,0,4,4);
    ink.strokeStyle='#333a3d';ink.beginPath();ink.moveTo(0,4);ink.lineTo(4,0);ink.stroke();
    const missing=ctx.createPattern(tile,'repeat');
    for (const cell of this.app.renderer.land) {
      const { x, y } = hexGrid.center(cell);
      ctx.fillStyle = world.currentLens&&world.currentLens.values[cell]==null?missing:world.getCellColor(cell);
      ctx.fillRect(x * sx, y * sy, Math.max(1, hexGrid.W * sx), Math.max(1, hexGrid.H * sy));
    }
    const features = data.world.territorial_features || {};
    const rings = data.world.public_boundaries?.land_rings || [];
    if (rings.length) {
      ctx.strokeStyle='#ecd08e';ctx.lineWidth=.65;
      for(const ring of rings){
        ctx.beginPath();ctx.moveTo(ring[0]*sx,ring[1]*sy);
        for(let i=2;i<ring.length;i+=2)ctx.lineTo(ring[i]*sx,ring[i+1]*sy);
        ctx.stroke();
      }
    }
    if (this.app.renderer.layers.maritime) {
      ctx.fillStyle='#ffdd96';
      for(const marker of this.app.renderer.maritime.filter(item=>item.overview))
        ctx.fillRect(marker.x*sx-1,marker.y*sy-1,3,3);
    }
    if (this.app.renderer.territorialGeometryAvailable) {
      ctx.strokeStyle='#ecd08e';ctx.lineWidth=1;
      if(this.app.renderer.layers.dashes)for(const segment of features.dash_lines){
        ctx.beginPath();ctx.moveTo(segment[0]*sx,segment[1]*sy);
        for(let i=2;i<segment.length;i+=2)ctx.lineTo(segment[i]*sx,segment[i+1]*sy);
        ctx.stroke();
      }
      if(this.app.renderer.layers.markers)for (const marker of features.maritime_markers || []) {
        if (!marker.show_in_minimap) continue;
        ctx.fillStyle = '#ecd08e';
        ctx.fillRect(marker.x * sx - 1, marker.y * sy - 1, 2, 2);
      }
    }
  }

  draw() {
    if (this.collapsed) return;
    const { camera, data } = this.app;
    const view = camera.view();
    const sx = this.width / data.world.width;
    const sy = this.height / data.world.height;
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.drawImage(this.base, 0, 0);
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(view.x0 * sx, view.y0 * sy, (view.x1 - view.x0) * sx, (view.y1 - view.y0) * sy);
  }
}
