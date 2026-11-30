import {localized,t} from '../i18n.js';

export class Pedia {
  constructor(app) {
    this.app=app;this.modal=document.querySelector('#almanac-modal');
    document.querySelector('#btn-close-almanac').onclick=()=>this.hide();
    this.modal.onclick=e=>{if(e.target===this.modal)this.hide();};
  }
  show(id) {
    this.app.closePopovers();
    const sources=this.app.data.sources,body=document.querySelector('#almanac-body');
    body.replaceChildren();
    const label=document.createElement('p');label.className='source-count';
    label.textContent=t('source_count',{count:sources.length})+'　/　'+sources.reduce((n,s)=>n+s.files.length,0)+' '+t('source_files');
    body.append(label);
    const search=document.createElement('input');search.type='search';search.placeholder=t('source_search');body.append(search);
    const help=document.createElement('details');help.id='atlas-help';
    const heading=document.createElement('summary');heading.textContent=t('atlas_help');
    const keys=document.createElement('p');keys.textContent=t('atlas_keys');help.append(heading,keys);body.append(help);
    search.oninput=()=>{for(const item of body.querySelectorAll('.source-item'))item.hidden=!item.textContent.toLowerCase().includes(search.value.trim().toLowerCase());};
    for(const s of sources) {
      const item=document.createElement('details');item.className='source-item';item.dataset.source=s.id;item.open=s.id===(id||sources[0]?.id);
      const title=document.createElement('summary');title.textContent=localized(s,'title');item.append(title);
      const meta=document.createElement('p');meta.textContent=[s.publisher,s.vintage,localized(s,'used_for')].filter(Boolean).join('　·　');item.append(meta);
      const info=document.createElement('p');info.textContent=[localized(s,'description'),s.license].filter(Boolean).join('　');item.append(info);
      const list=document.createElement('div');list.className='source-files';
      for(const file of s.files) {
        const row=document.createElement('div'),link=document.createElement('a');
        link.textContent=file.file;link.href=file.url;link.target='_blank';link.rel='noopener noreferrer';
        const meta=document.createElement('small');meta.textContent=file.retrieved+'　·　'+file.bytes.toLocaleString()+' '+t('bytes');
        const hash=document.createElement('code');hash.textContent='SHA-256　'+file.sha256;
        row.append(link,meta,hash);list.append(row);
      }
      item.append(list);body.append(item);
    }
    this.modal.hidden=false;document.querySelector('#btn-close-almanac').focus();
    if(id) body.querySelector('[open]')?.scrollIntoView({block:'nearest'});
  }
  hide(){this.modal.hidden=true;document.querySelector('#btn-info').focus();}
}
