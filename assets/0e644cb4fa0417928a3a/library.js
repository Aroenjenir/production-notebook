/* Library Manager: tags, explicit connections, batch organization and cleanup. */
window.HTLibrary=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const relations={related:'Related to',explains:'Explains','manual-for':'Manual for',shows:'Shows'};
const inverse={related:'Related to',explains:'Explained by','manual-for':'Has manual',shows:'Shown in'};
let bulkDraft={action:'add-tags',tags:'',category:'',target:'',relation:'related'};
let ctx,tab='tags',chosenTag='',tagSearch='',resourceSearch='',linkSearch='',selected=new Set(),preview=null,sourceId='',busy=false;
const $=s=>document.querySelector(s);
function referenceDate(value,config){
 if(window.HTCMS)return window.HTCMS.formatDate(value,config);
 if(!value)return '';
 const [year,month,day]=value.split('-'),months=['January','February','March','April','May','June','July','August','September','October','November','December'];
 return months[Number(month)-1]?months[Number(month)-1]+' '+(day?Number(day)+', ':'')+year:value;
}
function baseMeta(resource,config){
 const type=config?.types?.find(t=>t.id===resource.type)?.label||resource.type||'Resource';
 return [type,referenceDate(resource.resourceDate,config),(resource.equipment||[]).join(', ')].filter(Boolean).join(' · ');
}
function resourceMeta(resource,config,resources=[]){
 const base=baseMeta(resource,config),key=(resource.title+' · '+base).toLocaleLowerCase('en');
 const duplicate=resources.some(other=>other.id!==resource.id&&String(other.title).toLocaleLowerCase('en')===String(resource.title).toLocaleLowerCase('en')&&(other.title+' · '+baseMeta(other,config)).toLocaleLowerCase('en')===key);
 return base+(duplicate?' · ID: '+resource.id:'');
}
function resourceLabel(resource,config,resources=[]){return resource.title+' · '+resourceMeta(resource,config,resources)}
function metaMarkup(resource){return `<small class="lm-resource-meta">${E(resourceMeta(resource,ctx.config(),ctx.resources()))}</small>`}
function updateSelectionUI(){
 for(const checkbox of document.querySelectorAll('#lmResourceList [data-lm-select]'))checkbox.checked=selected.has(checkbox.dataset.lmSelect);
 $('#lmSelectedCount').textContent=selected.size+' selected';
 $('#lmBulkPreview').disabled=selected.size===0;
 if($('#lmPreview'))$('#lmPreview').innerHTML='';
}
function tagInventory(resources){
 const map=new Map();for(const r of resources)for(const tag of new Set(r.tags||[])){if(!map.has(tag))map.set(tag,[]);map.get(tag).push(r.id)}
 return [...map].map(([tag,ids])=>({tag,ids,count:ids.length})).sort((a,b)=>a.tag.localeCompare(b.tag,'en',{sensitivity:'base',numeric:true}));
}
function connectionsFor(id,links){return links.filter(l=>l.source===id||l.target===id).map(l=>({id:l.source===id?l.target:l.source,label:l.source===id?relations[l.relation]:inverse[l.relation],...l}));}
function cleanup(resources,config){
 const equipmentTypes=new Set(config.types.filter(t=>t.kind==='equipment').map(t=>t.id));
 const key=name=>window.HTCMS?window.HTCMS.modelKey(name,config):name.trim().toLowerCase();
 const known=new Set(resources.filter(r=>equipmentTypes.has(r.type)).flatMap(r=>r.equipment||[]).map(key));
 const missing=new Map();for(const r of resources)for(const id of new Set(r.equipment||[])){if(known.has(key(id)))continue;const canonical=window.HTCMS?window.HTCMS.modelName(id,config):id;if(!missing.has(canonical))missing.set(canonical,[]);if(!missing.get(canonical).some(item=>item.id===r.id))missing.get(canonical).push(r)}
 const grouped=new Map();for(const t of tagInventory(resources)){const key=t.tag.trim().toLocaleLowerCase('en');if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(t.tag)}
 return {equipment:[...missing].map(([id,resources])=>({id,resources})),tagGroups:[...grouped.values()].filter(group=>group.length>1)};
}
function relatedMarkup(id,links,resources){
 const byId=new Map(resources.map(r=>[r.id,r]));
 return connectionsFor(id,links).filter(l=>byId.has(l.id)).map(l=>`<button class="related" data-open="${E(l.id)}"><span class="type">${E(l.label)}</span><br>${E(byId.get(l.id).title)}<small class="lm-resource-meta">${E(resourceMeta(byId.get(l.id),ctx?.config?.(),resources))}</small></button>`).join('');
}
function init(context){
 ctx=context;
 document.querySelector('main').insertAdjacentHTML('beforeend','<section id="libraryPage" class="content workspace-page" hidden><button class="back" data-workspace-back>← Back to Workspace</button><div class="eyebrow">Workspace</div><h1>Library Manager</h1><div class="panel workspace-library"><nav class="lm-tabs" id="lmTabs" aria-label="Library Manager tools"></nav><div class="lm-body" id="lmBody"></div></div></section>');
 document.addEventListener('click',async event=>{
  const manager=event.target.closest('[data-library-open]');if(manager){open('links',manager.dataset.libraryOpen);return}
  if(event.target.id==='libraryManager'){open();return}
  if(!event.target.closest('#libraryPage')||!ctx.editor())return;
  try{
   const tag=event.target.closest('[data-lm-tag]');if(tag){chosenTag=tag.dataset.lmTag;if(tab==='cleanup')tab='tags';preview=null;draw();return}
   const button=event.target.closest('[data-lm-action]');if(!button||busy)return;
   const action=button.dataset.lmAction;
   if(action==='tab'){tab=button.dataset.tab;preview=null;draw();return}
   if(action==='select-visible'){for(const r of filteredResources(resourceSearch))selected.add(r.id);preview=null;updateSelectionUI();return}
   if(action==='clear-selection'){selected.clear();preview=null;updateSelectionUI();return}
   if(action==='rename-tag'){await makePreview({action:'rename-tag',tag:chosenTag,replacement:$('#lmReplacement').value.trim()});return}
   if(action==='remove-tag'){await makePreview({action:'remove-tag',tag:chosenTag});return}
   if(action==='add-link'){await makePreview({action:'add-link',resourceIds:[$('#lmSource').value],target:$('#lmTarget').value,relation:$('#lmRelation').value});return}
   if(action==='remove-link'){
    const link=ctx.links()[Number(button.dataset.index)];if(!link)throw Error('That connection changed. Reopen the manager.');
    await makePreview({action:'remove-link',source:link.source,target:link.target,relation:link.relation});return;
   }
   if(action==='bulk-preview'){
    const op={action:$('#lmBulkAction').value,resourceIds:[...selected]};
    if(op.action.endsWith('tags'))op.tags=$('#lmBulkTags').value.split(',').map(s=>s.trim()).filter(Boolean);
    if(op.action.endsWith('category'))op.category=$('#lmBulkCategory').value;
    if(op.action==='add-link'){op.target=$('#lmBulkTarget').value;op.relation=$('#lmBulkRelation').value}
    await makePreview(op);return;
   }
   if(action==='cancel-preview'){preview=null;draw();return}
   if(action==='apply'){
    if(!preview)return;busy=true;button.disabled=true;
    try{const result=await ctx.api('/api/library/apply',{operation:preview.operation,snapshot:preview.snapshot});preview=null;await ctx.refresh();draw();ctx.toast(`Applied: ${result.resourceChanges} resource changes, ${result.linkChanges} connection changes.`)}
    finally{busy=false;if(button.isConnected)button.disabled=false}
   }
  }catch(error){ctx.toast(error.message)}
 });
 document.addEventListener('change',event=>{
  if(!event.target.closest?.('#libraryPage'))return;
  if(event.target.matches('[data-lm-select]')){if(event.target.checked)selected.add(event.target.dataset.lmSelect);else selected.delete(event.target.dataset.lmSelect);preview=null;updateSelectionUI();return}
  if(event.target.id==='lmBulkAction')updateBulkFields();
  if(event.target.closest('input,select')){preview=null;if($('#lmPreview'))$('#lmPreview').innerHTML='';}
 });
 document.addEventListener('input',event=>{
  if(!event.target.closest?.('#libraryPage'))return;
  if(event.target.id==='lmTagSearch'){tagSearch=event.target.value;redrawInput('lmTagSearch')}
  if(event.target.id==='lmResourceSearch'){resourceSearch=event.target.value;redrawInput('lmResourceSearch')}
  if(event.target.id==='lmLinkSearch'){linkSearch=event.target.value;redrawInput('lmLinkSearch')}
  if(!['lmTagSearch','lmResourceSearch','lmLinkSearch'].includes(event.target.id)){preview=null;if($('#lmPreview'))$('#lmPreview').innerHTML='';}
 });
}
function open(nextTab='tags',source=''){
 if(!ctx.editor()){ctx.toast('Sign in to manage the library.');return}
 tab=nextTab;sourceId=source;preview=null;selected=new Set();tagSearch='';resourceSearch='';linkSearch='';if(ctx.navigate('library')===false)return;draw();
}
function refreshed(){if(ctx.isActive()){const known=new Set(ctx.resources().map(r=>r.id));selected=new Set([...selected].filter(id=>known.has(id)));preview=null;draw()}}
function redrawInput(id){const el=$('#'+id),start=el.selectionStart,end=el.selectionEnd;draw();const replacement=$('#'+id);replacement.focus();replacement.setSelectionRange(start,end)}
function filteredResources(term){const q=term.toLowerCase();return ctx.resources().filter(r=>[resourceLabel(r,ctx.config(),ctx.resources()),...(r.equipment||[]).flatMap(name=>window.HTCMS?window.HTCMS.modelSearchValues(name,ctx.config()):[name]),...r.tags].join(' ').toLowerCase().includes(q)).sort((a,b)=>a.title.localeCompare(b.title,'en',{numeric:true,sensitivity:'base'}))}
function resourceOptions(chosen=''){return filteredResources('').map(r=>`<option value="${E(r.id)}" ${r.id===chosen?'selected':''}>${E(resourceLabel(r,ctx.config(),ctx.resources()))}</option>`).join('')}
function relationOptions(){return Object.entries(relations).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}
function previewHTML(){
 if(!preview)return '';
 return `<section class="lm-preview"><h3>Review changes</h3><p>${preview.resourceChanges} resource changes · ${preview.linkChanges} connection changes. No resources will be deleted.</p>${preview.operation.target&&ctx.resources().find(r=>r.id===preview.operation.target)?`<p><strong>Target:</strong> ${E(resourceLabel(ctx.resources().find(r=>r.id===preview.operation.target),ctx.config(),ctx.resources()))}</p>`:''}${preview.affected.length?`<ul>${preview.affected.map(r=>`<li><strong>${E(r.title)}</strong>${ctx.resources().find(item=>item.id===r.id)?metaMarkup(ctx.resources().find(item=>item.id===r.id)):''}<span class="muted">${E(r.change)}</span></li>`).join('')}</ul>`:'<p>Nothing would change. The selections may already have these tags or connections.</p>'}<div class="row"><button class="primary" data-lm-action="apply" ${preview.affected.length?'':'disabled'}>Apply these changes</button><button class="secondary" data-lm-action="cancel-preview">Cancel</button></div></section>`;
}
function tagsView(){
 const all=tagInventory(ctx.resources()),visible=all.filter(t=>t.tag.toLowerCase().includes(tagSearch.toLowerCase()));
 if(!all.some(t=>t.tag===chosenTag))chosenTag=visible[0]?.tag||all[0]?.tag||'';
 const affected=ctx.resources().filter(r=>r.tags.includes(chosenTag));
 return `<p class="muted">Rename a tag or merge it into an existing tag. Removing a tag only removes its assignments.</p><div class="lm-split"><section><label>Find a tag<input id="lmTagSearch" value="${E(tagSearch)}" placeholder="Search tags…"></label><div class="lm-tag-list">${visible.map(t=>`<button class="${chosenTag===t.tag?'active':''}" data-lm-tag="${E(t.tag)}"><span>${E(t.tag)}</span><span>${t.count}</span></button>`).join('')||'<p class="muted">No matching tags.</p>'}</div></section><section><h3>${chosenTag?E(chosenTag):'No tag selected'}</h3><p>${affected.length} resources use this tag.</p><label>New or existing tag name<input id="lmReplacement" placeholder="Enter a tag to rename or merge into"></label><div class="row" style="margin:14px 0"><button class="primary" data-lm-action="rename-tag" ${chosenTag?'':'disabled'}>Preview rename / merge</button><button class="secondary danger" data-lm-action="remove-tag" ${chosenTag?'':'disabled'}>Preview removal</button></div><div class="lm-resource-list">${affected.map(r=>`<div>${E(r.title)}${metaMarkup(r)}</div>`).join('')}</div></section></div><div id="lmPreview">${previewHTML()}</div>`;
}
function linksView(){
 const choices=filteredResources(''),source=sourceId||choices[0]?.id||'',target=choices.find(r=>r.id!==source)?.id||'';
 const byId=new Map(ctx.resources().map(r=>[r.id,r]));
 const rows=ctx.links().map((l,i)=>({l,i})).filter(({l})=>[byId.get(l.source)?resourceLabel(byId.get(l.source),ctx.config(),ctx.resources()):'',byId.get(l.target)?resourceLabel(byId.get(l.target),ctx.config(),ctx.resources()):'',relations[l.relation]].join(' ').toLowerCase().includes(linkSearch.toLowerCase()));
 return `<p class="muted">Create explicit connections between entries. They appear from both ends. Removing a connection never deletes either resource.</p><div class="lm-form-grid"><label>From<select id="lmSource">${resourceOptions(source)}</select></label><label>Relationship<select id="lmRelation">${relationOptions()}</select></label><label>To<select id="lmTarget">${resourceOptions(target)}</select></label></div><button class="primary" data-lm-action="add-link" ${ctx.resources().length>1?'':'disabled'}>Preview connection</button><label style="margin-top:22px">Find existing connections<input id="lmLinkSearch" value="${E(linkSearch)}" placeholder="Search linked titles…"></label><div class="lm-connections">${rows.map(({l,i})=>`<div class="lm-connection"><div><strong>${E(byId.get(l.source)?.title||'Missing resource')}</strong>${byId.has(l.source)?metaMarkup(byId.get(l.source)):''}<span class="type">${E(relations[l.relation])}</span> → ${E(byId.get(l.target)?.title||'Missing resource')}${byId.has(l.target)?metaMarkup(byId.get(l.target)):''}</div><button class="subtle danger" data-lm-action="remove-link" data-index="${i}">Remove link</button></div>`).join('')||'<p class="muted">No matching connections yet.</p>'}</div><div id="lmPreview">${previewHTML()}</div>`;
}
function bulkView(){
 return `<p class="muted">Select resources, choose an action, then review the affected entries. Selections are kept while searching.</p><div class="lm-split"><section><label>Find resources<input id="lmResourceSearch" value="${E(resourceSearch)}" placeholder="Search titles, equipment models or tags…"></label><div class="row" style="margin:10px 0"><button class="secondary" data-lm-action="select-visible">Select visible</button><button class="subtle" data-lm-action="clear-selection">Clear selection</button><strong id="lmSelectedCount" aria-live="polite">${selected.size} selected</strong></div><div class="lm-resource-list" id="lmResourceList">${filteredResources(resourceSearch).map(r=>`<label class="lm-check"><input type="checkbox" data-lm-select="${E(r.id)}" ${selected.has(r.id)?'checked':''}><span>${E(r.title)}${metaMarkup(r)}</span></label>`).join('')||'<p>No matching resources.</p>'}</div></section><section><label>Action<select id="lmBulkAction"><option value="add-tags">Add tags</option><option value="remove-tags">Remove tags</option><option value="add-category">Add a category</option><option value="remove-category">Remove a category</option><option value="add-link">Link to a resource</option></select></label><label id="lmBulkTagField">Tags, separated by commas<input id="lmBulkTags" placeholder="audio, routing"></label><label id="lmBulkCategoryField" hidden>Category<select id="lmBulkCategory">${ctx.config().categories.map(c=>`<option value="${E(c.id)}">${E(c.label)}</option>`).join('')}</select></label><div id="lmBulkLinkFields" hidden><label>Relationship<select id="lmBulkRelation">${relationOptions()}</select></label><label>Target resource<select id="lmBulkTarget">${resourceOptions()}</select></label></div><button class="primary" style="margin-top:15px" id="lmBulkPreview" data-lm-action="bulk-preview" ${selected.size?'':'disabled'}>Preview batch changes</button></section></div><div id="lmPreview">${previewHTML()}</div>`;
}
function updateBulkFields(){const action=$('#lmBulkAction').value;$('#lmBulkTagField').hidden=!action.endsWith('tags');$('#lmBulkCategoryField').hidden=!action.endsWith('category');$('#lmBulkLinkFields').hidden=action!=='add-link'}
function cleanupView(){
 const report=cleanup(ctx.resources(),ctx.config());
 return `<p class="muted">These are review suggestions, not automatic corrections. Connections to deleted resources are removed automatically. Tags are derived from assignments, so there is no separate list of unused tags to delete.</p><h3>Tags differing only in case or surrounding spaces</h3>${report.tagGroups.map(group=>`<p>${group.map(t=>`<button class="secondary" data-lm-tag="${E(t)}">${E(t)}</button>`).join(' ')}</p>`).join('')||'<p class="muted">No case-only duplicates found.</p>'}<h3 style="margin-top:25px">Equipment models without a matching equipment record</h3><p class="muted">A match requires an equipment-type record with that model assigned in its equipment models field. A model without its own equipment record may be intentional.</p>${report.equipment.map(item=>`<section class="lm-warning"><strong>${E(item.id)}</strong><div>${item.resources.map(r=>`<button class="related" data-open="${E(r.id)}">${E(r.title)}${metaMarkup(r)}</button>`).join('')}</div></section>`).join('')||'<p class="muted">All used equipment models have matching records.</p>'}`;
}
function draw(){
 if($('#lmBulkAction'))bulkDraft={action:$('#lmBulkAction').value,tags:$('#lmBulkTags').value,category:$('#lmBulkCategory').value,target:$('#lmBulkTarget').value,relation:$('#lmBulkRelation').value};
 $('#lmTabs').innerHTML=[['tags','Tags'],['links','Connections'],['bulk','Bulk organize'],['cleanup','Cleanup']].map(([value,label])=>`<button class="${tab===value?'active':''}" data-lm-action="tab" data-tab="${value}">${label}</button>`).join('');
 $('#lmBody').innerHTML=tab==='tags'?tagsView():tab==='links'?linksView():tab==='bulk'?bulkView():cleanupView();
 if(tab==='bulk'){for(const [id,key] of [['lmBulkAction','action'],['lmBulkTags','tags'],['lmBulkCategory','category'],['lmBulkTarget','target'],['lmBulkRelation','relation']])if(bulkDraft[key])$('#'+id).value=bulkDraft[key];updateBulkFields();}
}
async function makePreview(operation){busy=true;try{preview=await ctx.api('/api/library/preview',{operation});$('#lmPreview').innerHTML=previewHTML();$('#lmBody .lm-preview')?.scrollIntoView({block:'nearest',behavior:'smooth'})}finally{busy=false}}
return {init,open,refreshed,connectionsFor,relatedMarkup,tagInventory,cleanup,resourceMeta,resourceLabel};
})();
