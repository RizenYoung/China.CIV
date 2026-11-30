export function createAppApi(app) {
  const staticLayers = new Map();
  const overlays = new Map();
  const modes = new Map();
  const toggles = new Map();

  const api = {
    registerStaticLayer(layer) {
      if (!layer?.id || typeof layer.draw !== 'function') throw new TypeError('A static layer needs an id and draw function');
      staticLayers.set(layer.id, layer);
      app.draw(true);
      return () => { staticLayers.delete(layer.id); app.draw(true); };
    },
    registerOverlay(overlay) {
      if (!overlay?.id || typeof overlay.draw !== 'function') throw new TypeError('An overlay needs an id and draw function');
      overlays.set(overlay.id, overlay);
      app.draw();
      return () => { overlays.delete(overlay.id); app.draw(); };
    },
    registerMode(id, mode) {
      modes.set(id, mode);
      return () => modes.delete(id);
    },
    loadData(name) { return app.dataLoader.loadFile(name); },
    setHighlight(value) { app.highlight = value; app.draw(); },
    ui: {
      dock(element) { const dock=document.querySelector('#plugin-dock');dock.hidden=false;dock.append(element); },
      addMapToggle(toggle) {
        toggles.set(toggle.id, toggle);
        const row=document.createElement('label');row.className='layer-row plugin-toggle';row.dataset.plugin=toggle.id;
        const input=document.createElement('input');input.type='checkbox';input.checked=!!toggle.get?.();
        input.onchange=()=>{toggle.set?.(input.checked);app.draw(true);};
        const title=document.createElement('span');title.textContent=toggle.label;
        row.append(input,title);document.querySelector('#layer-list').append(row);
        return () => { toggles.delete(toggle.id);row.remove(); };
      }
    },
    drawStaticLayers(ctx) {
      const state = { ctx, app, renderer: app.renderer, world: app.world, camera: app.camera };
      for (const layer of [...staticLayers.values()].sort((a, b) => (a.z || 0) - (b.z || 0))) {
        const rpx = app.hexGrid.radius * app.camera.scale;
        if (layer.visible?.(state) === false || rpx < (layer.minRpx || 0) || rpx >= (layer.maxRpx || Infinity)) continue;
        layer.draw(state);
      }
    },
    drawOverlays(ctx) {
      const state = { ctx, app, renderer: app.renderer, world: app.world, camera: app.camera };
      if (typeof app.highlight === 'function') app.highlight(state);
      for (const overlay of overlays.values()) if (overlay.visible?.(state) !== false) overlay.draw(state);
    },
    get toggles() { return [...toggles.values()]; },
    get modes() { return modes; }
  };
  return api;
}
