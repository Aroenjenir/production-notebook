/* Dylan’s Production Notebook. No framework or external JavaScript dependencies. */
(()=>{
'use strict';
const published=!!window.HTPublished;
const $=s=>document.querySelector(s),E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let types={equipment:'Equipment record',manual:'Manufacturer manual',guide:'Manual',article:'Concept article',photo:'Annotated image',video:'YouTube video'};
let sections={all:'All resources',equipment:'Equipment',manual:'Manufacturer manuals',guide:'Manuals',article:'Concepts',photo:'Annotated images',video:'YouTube videos',settings:'Workspace'};
let activePhoto='primary',workspacePage=null,newArticleBody=null;
let siteConfig=null,categoryFilter='',fieldDraft={};
let resourceLinks=[],records=[],editor=false,csrf=null,category='all',selected=null,query='',editing=null,placing=false,pinEdit=null,selectedPin=null,loading=true;
let routesReady=false,routeError=false;
function viewHash(){
 if(selected){const resource=records.find(r=>r.id===selected);return resource?.slug?'#/r/'+encodeURIComponent(resource.slug):'#/resource/'+encodeURIComponent(selected)}
 const path=category==='all'?'#/':'#/section/'+encodeURIComponent(category),params=[];
 if(query)params.push('q='+encodeURIComponent(query));
 if(categoryFilter)params.push('category='+encodeURIComponent(categoryFilter));
 return path+(params.length?'?'+params.join('&'):'');
}
function syncURL(replace=false){
 if(!routesReady||routeError||!window.history?.pushState)return;
 const hash=viewHash();if(hash===(window.location.hash||'#/'))return;
 window.history[replace?'replaceState':'pushState'](null,'',hash);
}
function applyURL(){
 if(!routesReady)return;
 if(!leaveWorkspace()){syncURL(true);return}
 selected=null;category='all';query='';categoryFilter='';routeError=false;activePhoto='primary';placing=false;selectedPin=null;
 try{
  const url=new URL((window.location?.hash||'#/').slice(1)||'/', 'https://notebook.invalid');
  const resource=url.pathname.match(/^\/resource\/([^/]+)\/?$/),section=url.pathname.match(/^\/section\/([^/]+)\/?$/);
  const readable=url.pathname.match(/^\/r\/([^/]+)\/?$/);
  if(readable){const slug=decodeURIComponent(readable[1]);selected=records.find(r=>r.slug===slug)?.id||null;if(!selected)routeError='resource'}
  else if(resource)selected=decodeURIComponent(resource[1]);
  else if(section){const id=decodeURIComponent(section[1]);if(id==='all'||Object.hasOwn(sections,id))category=id;else routeError=true}
  else if(url.pathname!=='/')routeError=true;
  if(!selected){query=url.searchParams.get('q')||'';const filter=url.searchParams.get('category')||'';if(siteConfig.categories.some(c=>c.id===filter))categoryFilter=filter}
 }catch{routeError=true}
 $('#search').value=query;render(true);window.scrollTo(0,0);
}
window.addEventListener('hashchange',applyURL);
const sortChoices={'updated-desc':'Recently updated','updated-asc':'Least recently updated','date-desc':'Date: newest first','date-asc':'Date: oldest first','title-asc':'Title: A–Z','title-desc':'Title: Z–A','type-asc':'Type: A–Z','type-desc':'Type: Z–A'};
let sortOrder='updated-desc',personalSort=null;
try{const saved=localStorage.getItem('production-notebook-sort');if(Object.hasOwn(sortChoices,saved)){sortOrder=saved;personalSort=saved}}catch{}
function sortOptions(){return `<label class="sort-label">Sort <select id="sortOrder" aria-label="Sort resources"><option value="site-default" ${!personalSort?'selected':''}>Site default (${E(sortChoices[siteConfig?.defaultSort]||sortChoices['updated-desc'])})</option>${Object.entries(sortChoices).map(([value,label])=>`<option value="${value}" ${personalSort&&sortOrder===value?'selected':''}>${label}</option>`).join('')}</select></label>`}
const uid=()=>crypto.randomUUID?crypto.randomUUID():'id-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const split=s=>[...new Set(s.split(',').map(v=>v.trim()).filter(Boolean))];
function toast(s){$('#toast').textContent=s;$('#toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').hidden=true,5500)}
async function api(path,data){
 if(published)return window.HTPublished.api(path,data);
 const options={credentials:'same-origin'};
 if(data!==undefined){options.method='POST';options.headers={'Content-Type':'application/json','X-CSRF-Token':csrf||''};options.body=JSON.stringify(data)}
 const response=await fetch(path,options);let value;
 try{value=await response.json()}catch{throw Error('The server returned an unreadable response.')}
 if(!response.ok){if(response.status===401&&path!=='/api/login'){editor=false;csrf=null;render()}throw Error(value.error||'Request failed.')}
 return value;
}
async function refresh(){
 const [config,data,connections]=await Promise.all([api('/api/config'),api('/api/resources'),api('/api/links')]);HTSheets.clear();HTDocs.clear();siteConfig=config;if(!personalSort)sortOrder=config.defaultSort||'updated-desc';records=data.resources;resourceLinks=connections.links;
 types=Object.fromEntries(config.types.map(t=>[t.id,t.label]));sections={all:'All resources',...Object.fromEntries(config.types.filter(t=>t.visible).map(t=>[t.id,t.plural])),settings:'Workspace'};
 if(published)delete sections.settings;
 document.documentElement.style.setProperty('--red',config.accent);
 const identity={name:'Dylan’s Production Notebook',subtitle:'BROADCAST · THEATER · LIVE EVENTS',icon:'📓',...config.identity};
 $('#siteBrandName').textContent=identity.name;$('#siteBrandSubtitle').textContent=identity.subtitle;document.title=identity.name;
 if(identity.icon)$('#siteIcon').setAttribute('href','data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="85">'+E(identity.icon)+'</text></svg>'));else $('#siteIcon').removeAttribute('href');
 $('#type').innerHTML=config.types.map(t=>`<option value="${E(t.id)}">${E(t.label)}</option>`).join('');
 $('#attachment').accept=config.extensions.join(',');
 if(category!=='all'&&category!=='settings'&&!types[category])category='all';
 if(categoryFilter&&!config.categories.some(c=>c.id===categoryFilter))categoryFilter='';
 if(editor){const [a,b]=await Promise.all([api('/api/templates'),api('/api/notes')]);HTTemplates.setItems(a.templates,b.notes)}
 loading=false;updateModelSuggestions();render();HTLibrary.refreshed();
}
function leaveWorkspace(){if(workspacePage==='site'&&!HTCMS.canLeave())return false;if(['templates','notes'].includes(workspacePage)&&!HTTemplates.canLeave())return false;workspacePage=null;return true}
function navigateWorkspace(page){if(page!==workspacePage&&!leaveWorkspace())return false;routeError=false;workspacePage=page;selected=null;category='settings';render();window.scrollTo(0,0);return true}
function modelOptions(value,multiple){
 const seen=new Set(),models=[];
 for(const r of records)for(const raw of r.equipment||[]){const name=HTCMS.modelName(raw,siteConfig),key=HTCMS.modelKey(name,siteConfig);if(name&&!seen.has(key)){seen.add(key);models.push(name)}}
 models.sort((a,b)=>a.localeCompare(b,'en',{numeric:true,sensitivity:'base'}));
 const comma=multiple?value.lastIndexOf(','):-1,prefix=comma<0?'':value.slice(0,comma+1)+' ',used=new Set(comma<0?[]:split(value.slice(0,comma)).map(v=>HTCMS.modelKey(v,siteConfig)));
 return models.filter(name=>!used.has(HTCMS.modelKey(name,siteConfig))).map(name=>prefix+name);
}
function updateModelSuggestions(){
 for(const [selector,id,multiple] of [['#resourceForm input[name=equipment]','resourceModelSuggestions',true],['#pinForm input[name=equipment]','pinModelSuggestions',false]]){
  const field=$(selector),list=$('#'+id);if(!field||!list)continue;
  if(siteConfig?.suggestEquipmentModels===false){field.removeAttribute('list');list.innerHTML='';continue}
  field.setAttribute('list',id);list.innerHTML=modelOptions(field.value||'',multiple).map(value=>`<option value="${E(value)}"></option>`).join('');
 }
}
document.addEventListener('input',event=>{if(event.target.matches?.('#resourceForm input[name=equipment],#pinForm input[name=equipment]'))updateModelSuggestions()});
function kind(id){return siteConfig?.types.find(t=>t.id===id)?.kind||'text'}
function formatResourceDate(value){return HTCMS.formatDate(value,siteConfig)}
function setDatePrecision(convert=true){
 const month=$('#datePrecision').value==='month',full=$('#resourceDate'),partial=$('#resourceMonth');
 if(convert){
  if(month&&full.value)partial.value=full.value.slice(0,7);
  if(!month&&partial.value&&!full.value.startsWith(partial.value+'-'))full.value='';
 }
 full.hidden=month;full.disabled=month;partial.hidden=!month;partial.disabled=!month;
}
$('#datePrecision').addEventListener('change',()=>setDatePrecision());
function bodyHTML(r){return r.bodyFormat==='html'?r.body:r.bodyFormat==='markdown'?HTCMS.markdown(r.body):E(r.body)}
function bodyClass(r){return ['markdown','html'].includes(r.bodyFormat)?'article formatted':'article'}
function categoryOptions(){return `<label class="sort-label">Category <select id="categoryFilter" aria-label="Filter by category"><option value="">All categories</option>${siteConfig.categories.map(c=>`<option value="${E(c.id)}" ${categoryFilter===c.id?'selected':''}>${E(c.label)}</option>`).join('')}</select></label>`}
function customInputs(type,values){const definition=siteConfig.types.find(t=>t.id===type);return (definition?.fields||[]).map(f=>`<label>${E(f.label)}${f.required?' *':''}${f.kind==='textarea'?`<textarea data-custom="${E(f.id)}" ${f.required?'required':''}>${E(values[f.id]||'')}</textarea>`:`<input data-custom="${E(f.id)}" type="${f.kind==='url'?'url':f.kind==='number'?'number':'text'}" step="any" value="${E(values[f.id]||'')}" ${f.required?'required':''}>`}</label>`).join('')}

function youtubeID(raw){
 try{if(!/^https?:\/\//i.test(raw))raw='https://'+raw;const u=new URL(raw),host=u.hostname.toLowerCase().replace(/^www\./,''),p=u.pathname.split('/').filter(Boolean);let id;
 if(host==='youtu.be')id=p[0];else if(['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host))id=u.pathname==='/watch'?u.searchParams.get('v'):['shorts','live','embed'].includes(p[0])?p[1]:null;
 return /^[a-zA-Z0-9_-]{11}$/.test(id||'')?id:null}catch{return null}
}
const watchURL=r=>'https://www.youtube.com/watch?v='+r.videoId+(r.start?'&t='+r.start+'s':'');
function photoList(r){return [{id:'primary',title:r.photoTitle||'Main photo',file:r.file,pins:r.pins||[]},...(r.photos||[])]}
function photoTarget(r,id=activePhoto){return id==='primary'?r:(r.photos||[]).find(p=>p.id===id)}
function imageView(r){if(!r)return r;const p=photoList(r).find(p=>p.id===activePhoto)||photoList(r)[0];activePhoto=p.id;return {...r,photoId:p.id,file:p.file,pins:p.pins,title:r.title+' / '+p.title}}
function photoStrip(r){const photos=photoList(r);imageView(r);return `<div class="photo-strip" aria-label="Rack photos">${photos.map(p=>`<button class="photo-choice ${activePhoto===p.id?'active':''}" data-photo="${E(p.id)}" aria-pressed="${activePhoto===p.id}"><img src="${E(p.file?.url)}" alt=""><span>${E(p.title)} · ${p.pins.length} pins</span></button>`).join('')}</div>${editor?'<div class="row photo-actions"><button class="secondary" id="addPhotos">＋ Add photos</button><button class="subtle" id="renamePhoto">Rename photo</button>'+(activePhoto!=='primary'?'<button class="subtle danger" id="removePhoto">Remove photo</button>':'<span class="muted">Replace the main photo using Edit.</span>')+'<input id="rackPhotos" type="file" accept=".png,.jpg,.jpeg,.gif,.webp,.svg" multiple hidden></div>':''}`}
function searchText(r){return [r.title,r.summary,r.body,r.resourceDate||'',formatResourceDate(r.resourceDate),...r.tags,...r.equipment.flatMap(name=>HTCMS.modelSearchValues(name,siteConfig)),...Object.values(r.custom||{}),...(r.categories||[]).map(id=>siteConfig.categories.find(c=>c.id===id)?.label||''),...photoList(r).flatMap(photo=>[photo.title,...photo.pins.flatMap(p=>[p.label,p.equipment,p.note])])].join(' ').toLowerCase()}
function card(r){const prefs=siteConfig.cardDetails||{};return `<button class="card" data-open="${E(r.id)}">${kind(r.type)==='video'?`<div class="cover"><small>${E(siteConfig.identity?.name||'Production Notebook')} / VIDEO LIBRARY</small><b>▶</b><span>WATCH & LEARN</span></div>`:kind(r.type)==='image'&&r.file?`<img class="thumb" src="${E(r.file.url)}" alt="">`:''}<div class="card-body"><span class="type">${E(types[r.type])}</span><h3>${E(r.title)}</h3>${prefs.summary!==false?`<p>${E(r.summary)}</p>`:''}${prefs.tags!==false?r.tags.slice(0,3).map(t=>`<span class="tag">${E(t)}</span>`).join(''):''}</div><div class="card-foot"><span>${prefs.equipment!==false?E(r.equipment.join(' · ')||'Crew reference'):''}</span><span>${prefs.date!==false&&r.resourceDate?`<time datetime="${E(r.resourceDate)}">${E(formatResourceDate(r.resourceDate))}</time> · `:''}Open ↗</span></div></button>`}

function list(){
 const visible=HTCMS.sortResources(records.filter(r=>(category==='all'||r.type===category)&&(!categoryFilter||(r.categories||[]).includes(categoryFilter))&&(!query||searchText(r).includes(query.toLowerCase()))),sortOrder,types);
 $('#content').innerHTML=`<div class="hero"><div><div class="eyebrow">${E(siteConfig.identity?.name||'Dylan’s Production Notebook')} / Knowledge base</div><h1>${query?'Find your next answer.':category==='all'?E(siteConfig.heading):E(sections[category]||types[category])}</h1><p class="muted">${E(siteConfig.description)}</p></div>${editor?'<button class="primary" id="add">＋ Add resource</button>':''}</div><div class="section-head"><h2>${query?'Results for “'+E(query)+'”':category==='all'?'Explore the library':E(sections[category]||types[category])}</h2><div class="row library-controls">${categoryOptions()}${sortOptions()}<span class="muted">${visible.length} resources</span></div></div><div class="grid">${visible.length?visible.map(card).join(''):`<div class="empty"><h3>No resources found.</h3><p class="muted">${published?'Try another search or category.':'Try another search, or sign in to add content.'}</p></div>`}</div>`;
}
function detail(){
 const r=records.find(r=>r.id===selected);if(!r){$('#content').innerHTML='<button id="back" class="back">← Back to library</button><h1>Resource not found</h1><p class="muted">This resource may have been removed or moved to Trash. Browse the library to find another reference.</p>';return}
 let body='';
 if(kind(r.type)==='video')body=`<div class="video" id="player"><div><h2>Ready when you are.</h2><p>Load the YouTube player to watch here.</p><button class="primary" id="loadVideo">▶ Load video</button></div></div><div class="row" style="margin:16px 0"><a class="secondary" href="${watchURL(r)}" target="_blank" rel="noopener">Watch on YouTube ↗</a><span class="muted">Starts at ${r.start||0}s</span></div><p class="muted" style="font-size:12px">If YouTube shows error 153, check that this page is opened at its server address and that browser privacy tools permit its referrer. Some owners also disable embedding. Use the YouTube link if playback is unavailable.</p><h2 style="margin:25px 0 12px">Crew notes</h2>${HTInline.markup(r,editor,bodyHTML(r))}`;
 else if(kind(r.type)==='image'&&r.file)body=photoStrip(r)+HTImages.markup(imageView(r),editor,placing,selectedPin)+`<div style="margin-top:20px">${HTInline.markup(r,editor,bodyHTML(r))}</div>`;
 else{body=`${HTInline.markup(r,editor,bodyHTML(r))}`;if(r.file)body+=HTDocs.supported(r)?HTDocs.markup(r):HTSheets.supported(r)?HTSheets.markup(r):r.file.mime==='application/pdf'?`<div class="section-head"><h3>${E(r.file.name)}</h3><a class="secondary" href="${E(r.file.url)}" target="_blank" rel="noopener">Open PDF ↗</a></div><iframe class="pdf" title="${E(r.file.name)}" src="${E(r.file.url)}"></iframe>`:r.file.mime.startsWith('image/')?`<img style="max-width:100%;margin-top:20px" src="${E(r.file.url)}" alt="${E(r.title)}">`:`<p style="margin-top:20px"><a class="secondary" href="${E(r.file.url)}" download>Download ${E(r.file.name)} ↓</a></p>`;}
 const related=records.filter(o=>o.id!==r.id&&o.equipment.some(id=>r.equipment.some(model=>HTCMS.modelKey(id,siteConfig)===HTCMS.modelKey(model,siteConfig))));
 $('#content').innerHTML=`<div class="row" style="justify-content:space-between;flex-wrap:wrap"><button id="back" class="back">← Back to library</button><button class="secondary" id="printResourceButton" title="Print the saved resource">Print / Save PDF</button></div><div class="hero"><div><div class="eyebrow">${E(types[r.type])}</div><h1>${E(r.title)}</h1><p class="muted">${E(r.summary)}</p></div>${editor?`<div>${['text','equipment'].includes(kind(r.type))?`<button class="secondary" data-save-template="${E(r.id)}">Save as template</button> `:''}<button class="secondary" data-history-open="${E(r.id)}">History</button> <button class="secondary" id="edit">Edit details</button> <button class="subtle danger" id="delete">Move to Trash</button></div>`:''}</div><div class="detail-grid"><section class="panel">${body}</section><section class="panel metadata">${kind(r.type)==='image'?`<h3>Image notes</h3>${(imageView(r).pins||[]).map((p,i)=>`<div data-annotation-note="${E(p.id)}" class="annotation ${selectedPin===p.id?'selected':''}"><strong>${i+1}. ${E(p.label)}</strong><div class="type">${E(p.equipment)}</div><p>${E(p.note)}</p>${editor?`<button class="subtle" data-edit-pin="${E(p.id)}">Edit</button><button class="subtle danger" data-delete-pin="${E(p.id)}">Remove</button>`:''}</div>`).join('')}`:'<h3>Reference details</h3>'}<dl><dt>Equipment models</dt><dd>${E(r.equipment.join(', ')||'Not assigned')}</dd>${(siteConfig.types.find(t=>t.id===r.type)?.fields||[]).map(f=>`<dt>${E(f.label)}</dt><dd>${E(r.custom?.[f.id]||"Not entered")}</dd>`).join('')}<dt>Categories</dt><dd>${(r.categories||[]).map(id=>E(siteConfig.categories.find(c=>c.id===id)?.label||id)).join(', ')||'None'}</dd><dt>Date</dt><dd>${r.resourceDate?`<time datetime="${E(r.resourceDate)}">${E(formatResourceDate(r.resourceDate))}</time>`:'Not recorded'}</dd><dt>Updated</dt><dd>${E(formatResourceDate(r.updated))}</dd><dt>Tags</dt><dd>${r.tags.map(t=>`<span class="tag">${E(t)}</span>`).join('')}</dd></dl><h3 style="margin-top:25px">Linked resources</h3>${HTLibrary.relatedMarkup(r.id,resourceLinks,records)||'<p class="muted">No direct connections yet.</p>'}${editor?`<button class="secondary" data-library-open="${E(r.id)}">Manage connections</button>`:''}<h3 style="margin-top:25px">Shared equipment models</h3>${related.map(o=>`<button class="related" data-open="${E(o.id)}">${E(o.title)}<small class="lm-resource-meta">${E(HTLibrary.resourceMeta(o,siteConfig,records))}</small></button>`).join('')||'<p class="muted">Use matching equipment models to connect resources.</p>'}</section></div>`;
}
function settings(){ $('#content').innerHTML=`<div class="eyebrow">${E(siteConfig.identity?.name||'Production Notebook')} / Workspace</div><h1>One library. One editor.</h1>${editor?'<p><button class="secondary" id="siteAdmin">Manage site →</button> <button class="secondary" id="libraryManager">Library Manager →</button> <button class="secondary" id="openTrash">Trash →</button> <button class="secondary" id="openTemplates">Article templates →</button> <button class="secondary" id="openNotes">Planning notes →</button></p>':''}<div class="settings"><section class="panel"><h2>Public reference, private editing</h2><p>Anyone who can reach this server can read the library and attachments. Only the configured editor account can save, delete or import content. There is no public signup.</p><p>Records and files live on this server, not in each visitor’s browser. Keep the server’s data directory on persistent storage.</p></section><section class="panel"><h2>Backups and migration</h2><p>Import the JSON export from the earlier prototype to move your content here. Import replaces the entire library, including attachments. Export a backup first.</p>${editor?'<div class="row"><a class="primary" href="/api/export" download>Export project</a><button id="import" class="secondary">Import project</button></div>':'<p>Sign in to access backup and import controls.</p>'}</section></div>`; }
function render(replaceURL=false){
 if(!loading){syncURL(replaceURL);const name=siteConfig.identity?.name||'Dylan’s Production Notebook',resource=records.find(r=>r.id===selected);document.title=resource?resource.title+' — '+name:name}
 $('#account').hidden=published;
 $('#account').textContent=editor?'Sign out':'Editor sign in';
 $('#nav').innerHTML=Object.entries(sections).map(([id,name])=>`<button data-category="${id}" class="${!selected&&category===id?'active':''}"><span>${E(name)}</span><small>${id==='settings'?'↗':id==='all'?records.length:records.filter(r=>r.type===id).length}</small></button>`).join('');
 if(!editor)workspacePage=null;
 $('#content').hidden=!!workspacePage;$('#cmsPage').hidden=workspacePage!=='site';$('#libraryPage').hidden=workspacePage!=='library';$('#trashPage').hidden=workspacePage!=='trash';HTTrash.mount();HTTemplates.mount(['templates','notes'].includes(workspacePage));
 if(workspacePage){$('#content').innerHTML='';if(['templates','notes'].includes(workspacePage))HTInline.mount();HTPrint.mount();HTHistory.mount();return}
 if(loading)return;if(routeError)$('#content').innerHTML='<button id="back" class="back">← Back to library</button><h1>'+ (routeError==='resource'?'Resource not found':'Page not found') +'</h1><p class="muted">This notebook link is not available. Browse the library to find a reference.</p>';else if(selected)detail();else if(category==='settings')settings();else list();HTImages.mount();HTInline.mount();HTPrint.mount();HTHistory.mount();HTSheets.mount();HTDocs.mount();
}
function open(id){if(!leaveWorkspace())return;routeError=false;activePhoto='primary';selected=id;placing=false;selectedPin=null;render();window.scrollTo(0,0)}
function typeFields(){
 $('#articleTemplateField').hidden=editing!==null||!['text','equipment'].includes(kind($('#type').value));const video=kind($('#type').value)==='video';$('#videoFields').hidden=!video;$('#fileLabel').hidden=video;$('#resourceForm').elements.youtube.required=video;
 for(const el of document.querySelectorAll('[data-custom]'))fieldDraft[el.dataset.custom]=el.value;
 $('#customFields').innerHTML=customInputs($('#type').value,fieldDraft);
}

async function editForm(id=null){
 await HTTemplates.ensureLoaded();newArticleBody=null;$('#templatePreview').hidden=true;$('#templatePreview').innerHTML='';$('#articleTemplate').innerHTML='<option value="">Choose a template</option>'+HTTemplates.picker();
 editing=id;fieldDraft={};const f=$('#resourceForm');f.reset();const r=records.find(r=>r.id===id);const savedDate=r?.resourceDate||'';$('#datePrecision').value=savedDate.length===7?'month':'full';$('#resourceDate').value=savedDate.length===10?savedDate:'';$('#resourceMonth').value=savedDate.slice(0,7);setDatePrecision(false);fieldDraft={...(r?.custom||{})};$('#customFields').innerHTML='';$('#bodyFields').hidden=r?.bodyFormat==='html';$('#visualContentHint').hidden=r?.bodyFormat!=='html';$('#bodyFormat').value=r?.bodyFormat==='html'?'plain':r?.bodyFormat||'plain';$('#bodyPreview').hidden=true;$('#formTitle').textContent=r?'Edit resource':'Add resource';
 if(r){for(const key of ['type','title','summary','body'])f.elements[key].value=r[key]||'';f.elements.equipment.value=(r.manualEquipment||r.equipment).join(', ');f.elements.tags.value=r.tags.join(', ');f.elements.youtube.value=r.videoId?watchURL(r):'';f.elements.start.value=r.start||0}
 else if(types[category])f.elements.type.value=category;
 $('#resourceCategories').innerHTML='<span>Categories</span>'+siteConfig.categories.map(c=>`<label class="check"><input type="checkbox" data-resource-category="${E(c.id)}" ${(r?.categories||[]).includes(c.id)?'checked':''}>${E(c.label)}</label>`).join('');
 $('#attached').textContent=r?.file?'Attached: '+r.file.name:'';updateModelSuggestions();typeFields();$('#resourceDialog').showModal();
}
function readFile(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)})}
function pinForm(id=null,point=null){const r=imageView(records.find(r=>r.id===selected)),p=(r.pins||[]).find(p=>p.id===id),f=$('#pinForm');f.reset();pinEdit={id,point,photoId:activePhoto};f.elements.number.max=String((r.pins||[]).length+(p?0:1));f.elements.number.value=String(p?(r.pins||[]).indexOf(p)+1:(r.pins||[]).length+1);if(p)for(const key of ['label','equipment','note'])f.elements[key].value=p[key]||'';updateModelSuggestions();$('#pinDialog').showModal()}
async function saveRecord(r){await api('/api/save',{...r,file:null,keepFile:!!r.file});await refresh()}
$('#type').onchange=typeFields;
$('#resourceForm').onsubmit=async event=>{
 event.preventDefault();const f=event.target,b=$('#saveButton');b.disabled=true;
 try{
  const old=records.find(r=>r.id===editing),type=f.elements.type.value,upload=$('#attachment').files[0];
  let file=null,videoId=null,start=0;
  if(kind(type)==='video'){videoId=youtubeID(f.elements.youtube.value.trim());if(!videoId)throw Error('Enter a valid individual YouTube video URL.');start=Number(f.elements.start.value)}
  else if(upload){if(upload.size>50*1024*1024)throw Error('Choose a file of 50 MB or smaller.');file={name:upload.name,mime:upload.type||'application/octet-stream',data:await readFile(upload)}}
  const resource={photoTitle:old?.photoTitle,photos:kind(type)==='image'?old?.photos||[]:[],custom:{...fieldDraft,...Object.fromEntries([...document.querySelectorAll('[data-custom]')].map(el=>[el.dataset.custom,el.value]))},categories:[...document.querySelectorAll('[data-resource-category]:checked')].map(el=>el.dataset.resourceCategory),bodyFormat:newArticleBody?.bodyFormat||(old?.bodyFormat==='html'?'html':$('#bodyFormat').value),resourceDate:$('#datePrecision').value==='month'?$('#resourceMonth').value:$('#resourceDate').value,id:old?.id||uid(),type,title:f.elements.title.value.trim(),summary:f.elements.summary.value,body:newArticleBody?newArticleBody.body:old?.bodyFormat==='html'?old.body:f.elements.body.value,manualEquipment:split(f.elements.equipment.value),equipment:split(f.elements.equipment.value),tags:split(f.elements.tags.value),videoId,start,file,keepFile:kind(type)!=='video'&&!upload&&!!old?.file,pins:kind(type)==='image'&&!upload?old?.pins||[]:[]};
  await api('/api/save',resource);await refresh();$('#resourceDialog').close();open(resource.id);toast('Saved to the shared library.');
 }catch(error){toast(error.message)}finally{b.disabled=false}
};
$('#loginForm').onsubmit=async event=>{
 event.preventDefault();const f=event.target,b=$('#loginSubmit');b.disabled=true;$('#loginError').textContent='';
 try{const s=await api('/api/login',{username:f.elements.username.value,password:f.elements.password.value});editor=s.editor;csrf=s.csrf;f.reset();$('#loginDialog').close();render();toast('Signed in as editor.')}
 catch(error){$('#loginError').textContent=error.message}finally{b.disabled=false}
};
$('#pinForm').onsubmit=async event=>{
 event.preventDefault();const b=$('#pinSave');b.disabled=true;
 try{const r=structuredClone(records.find(r=>r.id===selected)),f=event.target,target=photoTarget(r,pinEdit.photoId);target.pins=target.pins||[];const old=target.pins.find(p=>p.id===pinEdit.id),pin={id:old?.id||uid(),x:old?.x??pinEdit.point.x,y:old?.y??pinEdit.point.y,label:f.elements.label.value,equipment:f.elements.equipment.value.trim(),note:f.elements.note.value};target.pins=HTCMS.placeAnnotation(target.pins,pin,Number(f.elements.number.value));await saveRecord(r);$('#pinDialog').close();placing=false;selectedPin=pin.id;render()}
 catch(error){toast(error.message)}finally{b.disabled=false}
};
$('#search').oninput=e=>{if(!leaveWorkspace()){e.target.value=query;return}routeError=false;const wasResource=!!selected;query=e.target.value;selected=null;if(category==='settings')category='all';render(!wasResource)};
$('#account').onclick=async()=>{if(!editor){$('#loginError').textContent='';$('#loginDialog').showModal();return}if(!leaveWorkspace())return;try{await api('/api/logout',{});editor=false;csrf=null;placing=false;render();toast('Signed out.')}catch(error){toast(error.message)}};
document.addEventListener('click',async event=>{
 try{
 const close=event.target.closest('[data-close]');if(close){$('#'+close.dataset.close).close();return}
 const nav=event.target.closest('[data-category]');if(nav){if(!leaveWorkspace())return;routeError=false;category=nav.dataset.category;categoryFilter='';selected=null;query='';$('#search').value='';render();return}
 const resource=event.target.closest('[data-open]');if(resource){open(resource.dataset.open);return}
 const photo=event.target.closest('[data-photo]');if(photo){activePhoto=photo.dataset.photo;placing=false;selectedPin=null;render();return}
 const pin=event.target.closest('[data-pin]');if(pin){selectedPin=pin.dataset.pin;render();return}
 const ep=event.target.closest('[data-edit-pin]');if(ep&&editor){pinForm(ep.dataset.editPin);return}
 const dp=event.target.closest('[data-delete-pin]');if(dp&&editor){if(confirm('Remove this annotation?')){const r=structuredClone(records.find(r=>r.id===selected));const target=photoTarget(r);target.pins=target.pins.filter(p=>p.id!==dp.dataset.deletePin);await saveRecord(r)}return}
 const stage=event.target.closest('#stage');if(stage&&editor&&placing){const box=stage.getBoundingClientRect();pinForm(null,{x:Math.max(0,Math.min(1,(event.clientX-box.left)/box.width)),y:Math.max(0,Math.min(1,(event.clientY-box.top)/box.height))});return}
 switch(event.target.id){
 case 'applyArticleTemplate':if(editor&&editing===null){const template=HTTemplates.get($('#articleTemplate').value);if(!template)throw Error('Choose a template first.');if((newArticleBody||$('#resourceForm').elements.body.value)&&!confirm('Replace the new article content with this template?'))break;newArticleBody={body:template.body,bodyFormat:template.bodyFormat};$('#bodyFields').hidden=true;$('#visualContentHint').hidden=false;$('#templatePreview').hidden=false;$('#templatePreview').className=bodyClass(template);$('#templatePreview').innerHTML=bodyHTML(template)}break;
 case 'addPhotos':if(editor)$('#rackPhotos').click();break;
 case 'renamePhoto':if(editor){const r=structuredClone(records.find(r=>r.id===selected)),p=photoList(r).find(p=>p.id===activePhoto),title=prompt('Photo name (for example, Front, Rear, or Power detail):',p.title);if(title!==null&&title.trim()){if(activePhoto==='primary')r.photoTitle=title.trim();else photoTarget(r).title=title.trim();await saveRecord(r)}}break;
 case 'removePhoto':if(editor&&activePhoto!=='primary'&&confirm('Permanently remove this photo and its annotations? Export a backup first if you need a copy.')){const r=structuredClone(records.find(r=>r.id===selected));r.photos=r.photos.filter(p=>p.id!==activePhoto);await saveRecord(r);activePhoto='primary';selectedPin=null;placing=false;render()}break;
 case 'add':if(editor)await editForm();break;
 case 'edit':if(editor)await editForm(selected);break;
 case 'back':routeError=false;selected=null;placing=false;render();break;
 case 'place':if(editor){placing=!placing;render()}break;
 case 'delete':if(editor&&confirm('Move this resource to Trash? You can restore it later.')){await api('/api/delete',{id:selected});selected=null;await refresh();toast('Moved to Trash. Restore it from Workspace → Trash.')}break;
 case 'import':if(editor)$('#importInput').click();break;
 case 'loadVideo':{
  const r=records.find(r=>r.id===selected),player=$('#player');if(!r?.videoId)return;
  // A real HTTP/HTTPS origin is required. An origin parameter cannot manufacture a missing HTTP Referer.
  if(!['http:','https:'].includes(location.protocol)||location.origin==='null'){toast('Open this app at its server address, or use Watch on YouTube.');return}
  const src=new URL('https://www.youtube-nocookie.com/embed/'+r.videoId);src.searchParams.set('start',String(r.start||0));src.searchParams.set('origin',location.origin);src.searchParams.set('rel','0');
  const frame=document.createElement('iframe');frame.title=r.title;frame.src=src.href;frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';frame.allowFullscreen=true;
  player.classList.add('loaded');player.replaceChildren(frame);break;
 }
 }
 }catch(error){toast(error.message)}
});
let uploadingPhotos=false;
document.addEventListener('change',async e=>{
 if(e.target.id!=='rackPhotos'||!editor||uploadingPhotos)return;
 const files=[...e.target.files],resourceId=selected;
 if(!files.length)return;
 uploadingPhotos=true;let count=0;
 try{
  const existing=records.find(r=>r.id===resourceId);
  if((existing.photos||[]).length+files.length>29)throw Error('A rack can contain up to 30 photos.');
  if(files.some(f=>f.size>50*1024*1024))throw Error('Each photo must be 50 MB or smaller.');
  for(const file of files){
   const r=structuredClone(records.find(r=>r.id===resourceId)),id=uid();
   r.photos=[...(r.photos||[]),{id,title:file.name.replace(/\.[^.]+$/,''),pins:[],file:{name:file.name,mime:file.type,data:await readFile(file)}}];
   await saveRecord(r);count++;
   if(selected===resourceId){activePhoto=id;placing=false;selectedPin=null;render()}
  }
  toast(`${count} photo${count===1?'':'s'} added. Select a photo to annotate it.`);
 }catch(error){toast((count?`${count} photos saved. `:'')+error.message)}finally{uploadingPhotos=false;e.target.value=''}
});
$('#importInput').onchange=async event=>{
 try{const file=event.target.files[0];if(!file)return;if(file.size>250*1024*1024)throw Error('Backup exceeds the 250 MB import limit.');const project=JSON.parse(await file.text());if(!confirm('Replace the entire library with this backup? Export a backup first.'))return;await api('/api/import',project);selected=null;await refresh();toast('Project imported.')}
 catch(error){toast(error.message)}finally{event.target.value=''}
};
async function init(){try{const session=await api('/api/session');editor=session.editor;csrf=session.csrf;await refresh();routesReady=true;applyURL()}catch(error){$('#content').innerHTML=published?'<div class="notice">Could not load the published library. Open this site through its website address or the local preview, then reload.</div>':'<div class="notice">Could not load the library. Confirm the server is running, then reload.</div>';toast(error.message)}}
HTDocs.init({resource:()=>records.find(r=>r.id===selected),api});
HTSheets.init({resource:()=>records.find(r=>r.id===selected),api});
HTTemplates.init({resources:()=>records,editor:()=>editor,navigate:navigateWorkspace,bodyHTML,api,refresh,render,toast});
HTHistory.init({resources:()=>records,editor:()=>editor,bodyHTML,hasDraft:id=>HTInline.hasDraft(id),api,refresh,toast});
HTPrint.init({resource:()=>records.find(r=>r.id===selected),config:()=>siteConfig,kind,bodyHTML,photos:photoList,date:formatResourceDate,watchURL,toast});
HTInline.init({api:(path,data)=>path==='/api/content'&&/^(template|note):/.test(data?.id||'')?HTTemplates.saveContent(data):api(path,data),refresh,render,toast,resource:()=>['templates','notes'].includes(workspacePage)?HTTemplates.current():records.find(r=>r.id===selected)});
HTCMS.init({config:()=>siteConfig,editor:()=>editor,navigate:navigateWorkspace,api,refresh,toast});
HTLibrary.init({navigate:navigateWorkspace,isActive:()=>workspacePage==='library',config:()=>siteConfig,resources:()=>records,links:()=>resourceLinks,editor:()=>editor,api,refresh,toast});
HTTrash.init({navigate:navigateWorkspace,isActive:()=>workspacePage==='trash',config:()=>siteConfig,resources:()=>records,editor:()=>editor,api,refresh,toast});
HTImages.init({resource:()=>imageView(records.find(r=>r.id===selected)),kind,editor:()=>editor,placing:()=>placing,selectPin:id=>{selectedPin=id},render,api,refresh,toast});
document.addEventListener('change',e=>{if(e.target.id==='categoryFilter'&&(e.target.value===''||siteConfig.categories.some(c=>c.id===e.target.value))){categoryFilter=e.target.value;render()}if(e.target.id==='sortOrder'&&e.target.value==='site-default'){personalSort=null;sortOrder=siteConfig.defaultSort||'updated-desc';try{localStorage.removeItem('production-notebook-sort')}catch{}render()}if(e.target.id==='sortOrder'&&Object.hasOwn(sortChoices,e.target.value)){personalSort=e.target.value;sortOrder=e.target.value;try{localStorage.setItem('production-notebook-sort',sortOrder)}catch{}render()}});
init();
})();
