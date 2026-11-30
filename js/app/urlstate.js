export function readInitialUrl(app) {
  const params = new URLSearchParams(location.search);
  if (params.has('lens')) app.setLens(params.get('lens'));
  if(app.world.currentLens && params.has('range')){
    const range=params.get('range').split(',').map(Number),[lo,hi]=app.world.currentLens.domain;
    if(range.length===2&&range.every(Number.isFinite)&&lo<=range[0]&&range[0]<=range[1]&&range[1]<=hi){
      app.renderer.band=range;
      app.lenses.render(app.world.currentLens);
    }
  }
  const province = app.provinces.get(params.get('province'));
  if (province) app.openProvince(province);
  const city = app.cities.get(params.get('city'));
  if (city) app.openCity(city);
  const view = ['mx', 'my', 'zoom'].map(key => params.has(key) ? Number(params.get(key)) : NaN);
  if (view.every(Number.isFinite) && view[2] > 0) {
    app.camera.stop();
    app.camera.centerOn(view[0], view[1]);
    app.camera.scale = app.camera.clampScale(app.camera.fitScale * view[2]);
  }
}

export function updateUrl(app, extra = {}) {
  const url = new URL(location.href);
  for (const key of ['city', 'province', 'lens', 'mx', 'my', 'zoom', ...Object.keys(extra)]) url.searchParams.delete(key);
  if (app.renderer.selectedCity) url.searchParams.set('city', app.renderer.selectedCity.id);
  if (app.provincePanel.selectedProvince) url.searchParams.set('province', app.provincePanel.selectedProvince.code);
  if (app.world.currentLens) url.searchParams.set('lens', app.world.currentLens.id);
  for (const [key, value] of Object.entries(extra)) url.searchParams.set(key, value);
  history.replaceState(null, '', url);
}
