/* Site configuration and a small safe Markdown formatter. No raw HTML is executed. */
window.HTCMS=(()=>{
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ctx,draft,dirty=false;
function inline(value){
 let s=E(value);
 s=s.replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
 return s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,(_,label,url)=>`<a href="${url}" target="_blank" rel="noopener">${label}</a>`);
}
function markdown(value){
 let out=[],list=null,code=false,lines=[];
 const close=()=>{if(list){out.push('</'+list+'>');list=null}};
 for(const line of String(value||'').split('\n')){
  if(/^```/.test(line)){close();if(code){out.push('<pre><code>'+E(lines.join('\n'))+'</code></pre>');lines=[]}code=!code;continue}
  if(code){lines.push(line);continue}
  const heading=line.match(/^(#{1,3})\s+(.+)$/),bullet=line.match(/^[-*]\s+(.+)$/),number=line.match(/^\d+\.\s+(.+)$/);
  if(bullet||number){const kind=bullet?'ul':'ol';if(list!==kind){close();out.push('<'+kind+'>');list=kind}out.push('<li>'+inline((bullet||number)[1])+'</li>');continue}
  close();if(heading){const n=heading[1].length+1;out.push(`<h${n}>${inline(heading[2])}</h${n}>`)}else if(line.trim())out.push('<p>'+inline(line)+'</p>');
 }
 close();if(code)out.push('<pre><code>'+E(lines.join('\n'))+'</code></pre>');return out.join('');
}
function modelName(name,config){const text=String(name||'').trim();return (config?.modelAliases||[]).find(item=>item.alias.toLowerCase()===text.toLowerCase())?.model||text}
function modelKey(name,config){return modelName(name,config).toLowerCase()}
function modelSearchValues(name,config){const key=modelKey(name,config);return [name,modelName(name,config),...(config?.modelAliases||[]).filter(item=>modelKey(item.model,config)===key).map(item=>item.alias)]}
function formatDate(value,config){
 if(!value)return '';if(config?.dateFormat==='iso')return value;
 const [year,month,day]=value.split('-'),months=['January','February','March','April','May','June','July','August','September','October','November','December'];let name=months[Number(month)-1];if(!name)return value;
 if(config?.dateFormat==='short')name=name.slice(0,3);
 return name+' '+(day?Number(day)+', ':'')+year;
}
function preferenceFields(c){
 const identity={name:'Dylan’s Production Notebook',subtitle:'BROADCAST · THEATER · LIVE EVENTS',icon:'📓',...c.identity};
 const checks=(group,items)=>items.map(([key,label])=>`<label class="check"><input type="checkbox" data-preference="${group}" data-preference-key="${key}" ${c[group]?.[key]!==false?'checked':''}>${label}</label>`).join('');
 return `<h3>Site identity</h3><label>Site name<input id="cmsSiteName" value="${E(identity.name)}" maxlength="150" required></label><label>Sidebar subtitle<input id="cmsSubtitle" value="${E(identity.subtitle)}" maxlength="200"></label><label>Browser icon (emoji or short text)<input id="cmsIcon" value="${E(identity.icon)}" maxlength="16"><small>Leave blank for the browser's default icon.</small></label><h3>Browsing defaults</h3><label>Default sorting<select id="cmsDefaultSort">${[['updated-desc','Recently updated'],['updated-asc','Least recently updated'],['date-desc','Date: newest first'],['date-asc','Date: oldest first'],['title-asc','Title: A–Z'],['title-desc','Title: Z–A'],['type-asc','Type: A–Z'],['type-desc','Type: Z–A']].map(([key,label])=>`<option value="${key}" ${(c.defaultSort||'updated-desc')===key?'selected':''}>${label}</option>`).join('')}</select><small>Visitors can override this using Sort, or choose Site default to follow this setting.</small></label><label>Date display<select id="cmsDateFormat">${[['long','December 7, 2026 / December 2026'],['short','Dec 7, 2026 / Dec 2026'],['iso','2026-12-07 / 2026-12']].map(([key,label])=>`<option value="${key}" ${(c.dateFormat||'long')===key?'selected':''}>${label}</option>`).join('')}</select><small>This changes resource dates, preserving their full-date or month/year precision.</small></label><h3>Resource card details</h3>${checks('cardDetails',[['summary','Summary'],['tags','Tags'],['date','Reference date'],['equipment','Equipment models']])}<h3>Print metadata</h3>${checks('printOptions',[['referenceDate','Reference date'],['updated','Last updated'],['equipment','Equipment models'],['categories','Categories'],['tags','Tags'],['custom','Custom fields'],['printedOn','Printed-on timestamp']])}<h3>Equipment model aliases</h3><label>One alias = canonical model per line<textarea id="cmsModelAliases" rows="5" placeholder="M7CL = Yamaha M7CL">${E((c.modelAliases||[]).map(item=>item.alias+' = '+item.model).join('\n'))}</textarea></label><p class="muted">Aliases connect models in search, shared-equipment references and cleanup. Matching ignores case. Existing entries are preserved. Point each alias directly to the canonical model; chains are not supported.</p>`;
}
const controls=`<div class="format-tools row"><button type="button" data-format="heading">Heading</button><button type="button" data-format="bold"><b>Bold</b></button><button type="button" data-format="italic"><i>Italic</i></button><button type="button" data-format="list">• List</button><button type="button" data-format="link">Link</button><button type="button" data-format="code">Code</button><button type="button" id="previewBody">Preview</button></div>`;
function init(context){
 ctx=context;
 document.addEventListener('input',e=>{if(e.target.closest?.('#cmsPage'))dirty=true});
 document.addEventListener('change',e=>{if(e.target.closest?.('#cmsPage'))dirty=true});
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 document.querySelector('#resourceForm textarea[name=body]').insertAdjacentHTML('beforebegin','<select id="bodyFormat" aria-label="Text formatting"><option value="plain">Plain text</option><option value="markdown">Formatted text (Markdown)</option></select>'+controls);
 document.querySelector('#resourceForm textarea[name=body]').insertAdjacentHTML('afterend','<div id="bodyPreview" class="formatted panel" hidden></div>');
 document.querySelector('main').insertAdjacentHTML('beforeend','<section id="cmsPage" class="content workspace-page" hidden><button type="button" class="back" data-workspace-back>← Back to Workspace</button><div class="eyebrow">Workspace</div><h1>Manage site</h1><form id="cmsForm" class="panel workspace-form"><div class="fields" id="cmsFields"></div><div class="actions"><button class="secondary" type="button" data-workspace-back>Cancel</button><button class="primary" id="saveCMS">Save site settings</button></div></form></section>');
 document.querySelector('#cmsForm').onsubmit=async e=>{e.preventDefault();const b=document.querySelector('#saveCMS');b.disabled=true;try{collect();await ctx.api('/api/config',draft);dirty=false;await ctx.refresh();ctx.navigate(null);ctx.toast('Site settings saved.')}catch(e){ctx.toast(e.message)}finally{b.disabled=false}};
 document.addEventListener('click',event=>{
  const f=event.target.closest('[data-format]');
  if(f){const text=document.querySelector('#resourceForm textarea[name=body]'),a=text.selectionStart,b=text.selectionEnd,value=text.value.slice(a,b)||'Your text';const command=f.dataset.format;let replace=value;
   if(command==='heading')replace='## '+value;if(command==='bold')replace='**'+value+'**';if(command==='italic')replace='*'+value+'*';if(command==='list')replace=value.split('\n').map(l=>'- '+l).join('\n');if(command==='code')replace='`'+value+'`';if(command==='link'){const url=prompt('HTTP/HTTPS link address:','https://');if(!url)return;if(!/^https?:\/\/\S+$/.test(url)){ctx.toast('Enter an HTTP/HTTPS link.');return}replace='['+value+']('+url+')'}
   text.setRangeText(replace,a,b,'select');text.focus();document.querySelector('#bodyFormat').value='markdown';return;
  }
  if(event.target.id==='previewBody'){const p=document.querySelector('#bodyPreview');p.hidden=!p.hidden;p.innerHTML=markdown(document.querySelector('#resourceForm textarea[name=body]').value);return}
  if(event.target.id==='siteAdmin'){if(!ctx.editor())return;if(ctx.navigate('site')===false)return;draft=structuredClone(ctx.config());dirty=false;draw();return}
  if(event.target.closest('[data-workspace-back]')){ctx.navigate(null);return}
  if(!event.target.closest('#cmsPage')||!ctx.editor())return;
  try{
   const button=event.target.closest('[data-cms-action]');if(!button)return;collect();const action=button.dataset.cmsAction,index=Number(button.dataset.index);
   if(action==='addType'){draft.types.push({id:'type-'+Date.now().toString(36),label:'New resource',plural:'New resources',kind:'text',visible:true,fields:[]})}
   if(action==='removeType'){if(!confirm('Remove this resource type? Types containing records cannot be removed.'))return;draft.types.splice(index,1)}
   if(action==='up'&&index>0)[draft.types[index-1],draft.types[index]]=[draft.types[index],draft.types[index-1]];
   if(action==='down'&&index<draft.types.length-1)[draft.types[index+1],draft.types[index]]=[draft.types[index],draft.types[index+1]];
   if(action==='addField')draft.types[index].fields.push({id:'field-'+Date.now().toString(36),label:'New field',kind:'text',required:false});
   if(action==='removeField')draft.types[index].fields.splice(Number(button.dataset.field),1);
   if(action==='addCategory')draft.categories.push({id:'category-'+Date.now().toString(36),label:'New category'});
   if(action==='removeCategory')draft.categories.splice(index,1);
   dirty=true;draw();
  }catch(e){ctx.toast(e.message)}
 });
}
function draw(){
 const c=draft;
 const options=(list,selected)=>list.map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
 document.querySelector('#cmsFields').innerHTML=`<p class="muted">Manage your content structure here. Existing records keep their stable type IDs. Back up the project before major changes.</p>${preferenceFields(c)}<h3>Equipment models</h3><label class="check"><input type="checkbox" id="cmsModelSuggestions" ${c.suggestEquipmentModels!==false?'checked':''}>Suggest existing equipment models</label><p class="muted">Suggest names already used in your notebook when editing resources and annotations. New model names are always allowed.</p><h3>Homepage</h3><label>Heading<input id="cmsHeading" value="${E(c.heading)}" required></label><label>Description<input id="cmsDescription" value="${E(c.description)}"></label><label>Accent color<input id="cmsAccent" type="color" value="${E(c.accent)}"></label><h3>Resource types and navigation</h3><p class="muted">Types appear in this order. Hidden types remain available in All resources. A display style determines whether the app shows text, PDF/image attachments, annotations or a YouTube player.</p>${c.types.map((t,i)=>`<details class="cms-type" data-type-index="${i}" open><summary>${E(t.plural)} <span class="muted">· ${E(t.id)}</span></summary><div class="cms-type-body"><label>Stable ID<input data-key="id" value="${E(t.id)}" ${ctx.config().types.some(o=>o.id===t.id)?'readonly':''} required pattern="[a-z][a-z0-9_-]*"></label><div class="cms-columns"><label>Singular label<input data-key="label" value="${E(t.label)}" required></label><label>Navigation label<input data-key="plural" value="${E(t.plural)}" required></label></div><label>Display style<select data-key="kind">${options([['text','Text / article'],['equipment','Equipment record'],['pdf','PDF / image document'],['image','Annotated image'],['video','YouTube video'],['file','Downloadable attachment']],t.kind)}</select></label><label class="check"><input type="checkbox" data-key="visible" ${t.visible?'checked':''}>Show in navigation</label><div class="row"><button class="secondary" type="button" data-cms-action="up" data-index="${i}">↑ Move up</button><button class="secondary" type="button" data-cms-action="down" data-index="${i}">↓ Move down</button><button class="subtle danger" type="button" data-cms-action="removeType" data-index="${i}">Remove type</button></div><h4>Custom fields</h4>${t.fields.map((f,j)=>`<div class="cms-field" data-field-index="${j}"><div class="cms-columns"><label>Field ID<input data-field-key="id" value="${E(f.id)}" ${ctx.config().types.find(o=>o.id===t.id)?.fields.some(o=>o.id===f.id)?'readonly':''} required></label><label>Label<input data-field-key="label" value="${E(f.label)}" required></label></div><label>Field format<select data-field-key="kind">${options([['text','Short text'],['textarea','Long text'],['number','Number'],['url','Web link']],f.kind)}</select></label><label class="check"><input type="checkbox" data-field-key="required" ${f.required?'checked':''}>Required on future saves</label><button type="button" class="subtle danger" data-cms-action="removeField" data-index="${i}" data-field="${j}">Remove field</button></div>`).join('')}<button class="secondary" type="button" data-cms-action="addField" data-index="${i}">＋ Add field</button></div></details>`).join('')}<button class="secondary" type="button" data-cms-action="addType">＋ Add resource type</button><h3>Categories</h3><p class="muted">A resource can belong to multiple categories, independently of its type.</p>${c.categories.map((v,i)=>`<div class="cms-category cms-columns" data-category-index="${i}"><label>Stable ID<input data-category-key="id" value="${E(v.id)}" ${ctx.config().categories.some(o=>o.id===v.id)?'readonly':''} required></label><label>Name<input data-category-key="label" value="${E(v.label)}" required></label><button class="subtle danger" type="button" data-cms-action="removeCategory" data-index="${i}">Remove category</button></div>`).join('')}<button class="secondary" type="button" data-cms-action="addCategory">＋ Add category</button><h3>Upload formats</h3><p class="muted">PDFs, images, Excel (.xlsx), CSV and Word (.docx) files can be previewed. Other supported formats download as files; enabling DWG does not create a DWG viewer. Existing attachments remain readable when their format is disabled for new uploads.</p><div class="extension-grid">${['.pdf','.png','.jpg','.jpeg','.gif','.webp','.svg','.txt','.csv','.json','.zip','.docx','.xlsx','.pptx','.dwg','.dxf'].map(ext=>`<label class="check"><input type="checkbox" data-extension="${ext}" ${c.extensions.includes(ext)?'checked':''}>${ext}</label>`).join('')}</div>`;
}
function collect(){
 draft.identity={name:document.querySelector('#cmsSiteName').value,subtitle:document.querySelector('#cmsSubtitle').value,icon:document.querySelector('#cmsIcon').value};
 draft.defaultSort=document.querySelector('#cmsDefaultSort').value;draft.dateFormat=document.querySelector('#cmsDateFormat').value;
 for(const group of ['cardDetails','printOptions'])draft[group]=Object.fromEntries([...document.querySelectorAll('[data-preference="'+group+'"]')].map(el=>[el.dataset.preferenceKey,el.checked]));
 draft.modelAliases=document.querySelector('#cmsModelAliases').value.split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{const index=line.indexOf('=');if(index<1||!line.slice(index+1).trim())throw Error('Write each model alias as alias = canonical model.');return {alias:line.slice(0,index).trim(),model:line.slice(index+1).trim()}});
 draft.suggestEquipmentModels=document.querySelector('#cmsModelSuggestions').checked;
 const val=(el,selector)=>el.querySelector(selector).value;
 draft.heading=document.querySelector('#cmsHeading').value;draft.description=document.querySelector('#cmsDescription').value;draft.accent=document.querySelector('#cmsAccent').value;
 draft.types=[...document.querySelectorAll('[data-type-index]')].map(el=>({id:val(el,'[data-key=id]'),label:val(el,'[data-key=label]'),plural:val(el,'[data-key=plural]'),kind:val(el,'[data-key=kind]'),visible:el.querySelector('[data-key=visible]').checked,fields:[...el.querySelectorAll('[data-field-index]')].map(f=>({id:val(f,'[data-field-key=id]'),label:val(f,'[data-field-key=label]'),kind:val(f,'[data-field-key=kind]'),required:f.querySelector('[data-field-key=required]').checked}))}));
 draft.categories=[...document.querySelectorAll('[data-category-index]')].map(el=>({id:val(el,'[data-category-key=id]'),label:val(el,'[data-category-key=label]')}));
 draft.extensions=[...document.querySelectorAll('[data-extension]:checked')].map(el=>el.dataset.extension);
}
function placeAnnotation(pins,pin,number){
 const remaining=pins.filter(p=>p.id!==pin.id);
 if(!Number.isInteger(number)||number<1||number>remaining.length+1)throw Error('Choose an annotation number from 1 to '+(remaining.length+1)+'.');
 remaining.splice(number-1,0,pin);
 return remaining;
}
function sortResources(resources,mode='updated-desc',labels={}){
 const title=(a,b)=>String(a.title||'').localeCompare(String(b.title||''),'en',{numeric:true,sensitivity:'base'});
 const descending=mode.endsWith('-desc'),direction=descending?-1:1;
 const compareDate=(a,b,field)=>{
  const av=a[field]||'',bv=b[field]||'';
  if(!av||!bv)return av?-1:bv?1:0;
  if(field==='resourceDate'){
   const month=av.slice(0,7).localeCompare(bv.slice(0,7));
   if(month)return month*direction;
   // Within a month, keep an unspecified day after exact days in either direction.
   if(av.length!==bv.length)return av.length===7?1:-1;
  }
  return av.localeCompare(bv)*direction;
 };
 return [...resources].sort((a,b)=>{
  let result=0;
  if(mode.startsWith('title-'))result=title(a,b)*direction;
  else if(mode.startsWith('date-'))result=compareDate(a,b,'resourceDate');
  else if(mode.startsWith('type-'))result=String(labels[a.type]||a.type).localeCompare(String(labels[b.type]||b.type),'en',{numeric:true,sensitivity:'base'})*direction;
  else result=compareDate(a,b,'updated');
  return result||title(a,b)||String(a.id||'').localeCompare(String(b.id||''));
 });
}
return {init,markdown,placeAnnotation,sortResources,modelName,modelKey,modelSearchValues,formatDate,canLeave(){if(!dirty)return true;if(!confirm('Discard unsaved site settings?'))return false;dirty=false;return true}};
})();
