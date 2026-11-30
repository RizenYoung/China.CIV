import {metric} from '../format.js';
import {localized,t} from '../i18n.js';
export class Explorer {
  constructor(app) {
    this.app=app;this.panel=document.querySelector('#explorer-panel');this.box=document.querySelector('#explorer-content');
    const {columns,rows,fields}=app.data.prefectures;
    this.fields=fields.filter(f=>['int','float','pct','cny','years','minutes'].includes(f.format)&&f.key!=='cell');
    this.rows=rows.map(row=>Object.fromEntries(columns.map((key,i)=>[key,row[i]])));
    this.sort='population';this.dir=-1;this.x='population';this.y=app.dataLoader.isPublicAtlas?'elevation':'gdp';
    document.querySelector('#btn-close-explorer').onclick=()=>this.hide();
  }
  show(){
    this.panel.hidden=false;this.box.innerHTML=`<div class="axis-pickers"></div><canvas id="scatter" width="450" height="135" aria-label="${t('scatter_plot')}"></canvas><small id="scatter-caption"></small><div class="exp-table"></div>`;
    for(const [key,title] of [['x',t('axis_x')],['y',t('axis_y')]]){
      const lab=document.createElement('label');lab.textContent=title+' ';
      const sel=document.createElement('select');sel.setAttribute('aria-label',title);
      this.fields.forEach(f=>sel.add(new Option(localized(f,'label'),f.key)));sel.value=this[key];
      sel.onchange=()=>{this[key]=sel.value;this.chart();};lab.append(sel);this.box.firstChild.append(lab);
    }
    this.table();this.chart();this.app.draw();
  }
  hide(){this.panel.hidden=true;this.app.draw();}
  table(){
    const fields=[{key:'name',label:t('city_label')},...this.fields.filter(f=>['population','gdp','growth'].includes(f.key))];
    const table=document.createElement('table'),head=table.createTHead().insertRow();
    for(const field of fields){
      const th=document.createElement('th'),b=document.createElement('button');b.textContent=(field.label_i18n?localized(field,'label'):field.label)+(this.sort===field.key?(this.dir>0?' ↑':' ↓'):'');
      b.onclick=()=>{this.dir=this.sort===field.key?-this.dir:(field.key==='name'?1:-1);this.sort=field.key;this.table();};th.append(b);head.append(th);
    }
    const body=table.createTBody(),key=this.sort;
    const rows=this.rows.slice().sort((a,b)=>{
      if(a[key]==null||b[key]==null)return Number(a[key]==null)-Number(b[key]==null);
      return this.dir*(typeof a[key]==='string'?a[key].localeCompare(b[key],'zh-CN'):a[key]-b[key]);
    });
    for(const row of rows){
      const tr=body.insertRow();tr.tabIndex=0;tr.dataset.city=row.code;
      fields.forEach(f=>tr.insertCell().textContent=f.key==='name'?localized(this.app.cities.get(row.code),'full')||row.name:metric(row[f.key],f));
      tr.onclick=()=>this.select(row);tr.onkeydown=e=>{if(e.key==='Enter')this.select(row);};
      tr.onmouseenter=()=>this.hover(row);tr.onmouseleave=()=>this.hover(null);
    }
    this.box.querySelector('.exp-table').replaceChildren(table);this.mark();
  }
  mark(){
    const id=this.app.renderer.selectedCity?.id;
    this.box.querySelectorAll('tbody tr').forEach(t=>t.classList.toggle('current',t.dataset.city===id));
  }
  chart(){
    const canvas=this.box.querySelector('#scatter');if(!canvas)return;
    const ctx=canvas.getContext('2d'),width=canvas.clientWidth||450,h=140,dpr=devicePixelRatio;
    canvas.width=width*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
    const rows=this.rows.filter(r=>Number.isFinite(r[this.x])&&Number.isFinite(r[this.y]));
    const extent=key=>[Math.min(0,...rows.map(r=>r[key])),Math.max(0,...rows.map(r=>r[key]))];
    const [x0,x1]=extent(this.x),[y0,y1]=extent(this.y);
    ctx.font='10px "Microsoft YaHei",sans-serif';ctx.fillStyle='#bcb79f';ctx.strokeStyle='#405450';ctx.lineWidth=1;
    const sx=v=>79+(width-105)*(v-x0)/(x1-x0||1),sy=v=>h-24-(h-44)*(v-y0)/(y1-y0||1);
    for(let i=0;i<=2;i++){
      const t=i/2,y=sy(y0+t*(y1-y0));ctx.beginPath();ctx.moveTo(79,y);ctx.lineTo(width-24,y);ctx.stroke();
      const yField=this.fields.find(f=>f.key===this.y),xField=this.fields.find(f=>f.key===this.x);
      ctx.textAlign='right';ctx.fillText(this.axisTick(y0+t*(y1-y0),yField),72,y+3,66);
      ctx.textAlign='center';ctx.fillText(this.axisTick(x0+t*(x1-x0),xField),sx(x0+t*(x1-x0)),h-7,78);
    }
    this.dots=rows.map(row=>({row,x:sx(row[this.x]),y:sy(row[this.y])}));
    for(const p of this.dots){const sel=p.row.code===this.app.renderer.selectedCity?.id;ctx.fillStyle=sel?'#f5d697':'rgba(117,194,162,.85)';ctx.beginPath();ctx.arc(p.x,p.y,sel?5:3.4,0,Math.PI*2);ctx.fill();}
    const hit=e=>this.dots.reduce((best,p)=>{const d=Math.hypot(p.x-e.offsetX,p.y-e.offsetY);return d<best.d?{p,d}:best;},{d:9}).p;
    canvas.onclick=e=>{const p=hit(e);if(p)this.select(p.row,true);};
    canvas.onmousemove=e=>{const p=hit(e);canvas.title=p?localized(this.app.cities.get(p.row.code))||p.row.name:'';this.hover(p?.row);};
    canvas.onmouseleave=()=>this.hover(null);
    document.querySelector('#scatter-caption').textContent=t('scatter_caption',{units:this.rows.length.toLocaleString(),points:rows.length.toLocaleString()});
  }
  axisTick(value,field){
    if(!Number.isFinite(value))return t('no_data');
    if(field?.format==='cny'){
      const english=this.app.locale==='en';
      if(Math.abs(value)>=1e12)return `¥${metric(value/1e12,{format:'float'})}${english?'T':t('money_trillion')}`;
      if(Math.abs(value)>=1e8)return `¥${metric(value/(english?1e9:1e8),{format:'float'})}${english?'B':t('money_100m')}`;
      if(Math.abs(value)>=1e4)return `¥${metric(value/(english?1e6:1e4),{format:'float'})}${english?'M':t('money_10k')}`;
    }
    return metric(value,field).replace(/\s+(people|residents|CNY|years|events).*$/,'');
  }
  hover(row){this.app.renderer.hoverCity=row?this.app.cities.get(row.code):null;this.app.draw();}
  select(row,scroll=false){
    const c=this.app.cities.get(row.code);if(!c)return;
    this.app.focusCity(c,false);this.mark();this.chart();
    if(scroll)this.box.querySelector('tr.current')?.scrollIntoView({block:'nearest'});
  }
}
