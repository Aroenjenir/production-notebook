/* Editor-only reusable article templates and private planning notes. */
window.HTTemplates=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s),collections={templates:[],notes:[]};let ctx,loaded=false,mode='templates',item=null,name='',description='',isNew=false,busy=false;
const uid=()=>crypto.randomUUID?crypto.randomUUID():'entry-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const proxyId=()=>item?(mode==='notes'?'note:':'template:')+item.id:null;
function current(){return item?{...item,id:proxyId(),title:name,type:'article'}:null}
function dirty(){return !!item&&(isNew||name!==item.name||description!==item.description||HTInline.hasDraft(proxyId()))}
function discard(){if(item)HTInline.discard(proxyId());name=item?.name||'';description=item?.description||'';isNew=false;return true}
function canLeave(){if(busy||HTInline.isSaving(proxyId())){ctx.toast('Wait for the save to finish.');return false}if(dirty()&&!confirm('Discard unsaved '+(mode==='notes'?'planning note':'template')+' changes?'))return false;discard();return true}
function select(record){item=record?structuredClone(record):null;name=item?.name||'';description=item?.description||'';isNew=false}
function setItems(templates,notes){
 const old=item,changedMetadata=old&&(name!==old.name||description!==old.description);
 collections.templates=templates||[];collections.notes=notes||[];loaded=true;
 if(item&&!isNew){const fresh=collections[mode].find(r=>r.id===item.id);if(fresh){item=structuredClone(fresh);if(!changedMetadata){name=item.name;description=item.description}}}
}
async function ensureLoaded(){if(!loaded){const [a,b]=await Promise.all([ctx.api('/api/templates'),ctx.api('/api/notes')]);setItems(a.templates,b.notes)}}
async function open(next='templates',source=null){
 if(!ctx.editor())return;if(!canLeave())return;
 await ensureLoaded();mode=next;
 if(source){item={id:uid(),name:(source.title+' template').slice(0,150),description:'',body:source.body||'',bodyFormat:source.bodyFormat||'plain'};name=item.name;description='';isNew=true}
 else select(collections[mode][0]);
 ctx.navigate(mode);ctx.render();
}
function render(){
 const locked=busy||HTInline.isSaving(proxyId()),note=mode==='notes',label=note?'Planning notes':'Article templates';
 $('#documentPageTitle').textContent=label;
 $('#documentBody').innerHTML=`<p class="muted">${note?'Private notes about what you want to add or create. These do not appear in the public reference library.':'Reusable starting points for new written resources. Editing a template never changes articles already created from it.'}</p><div class="row document-actions"><button class="primary" data-document-action="new" ${locked?'disabled':''}>＋ ${note?'New note':'New template'}</button>${item?'<button class="secondary" data-document-action="duplicate">Duplicate</button>':''}${item&&!isNew?'<button class="subtle danger" data-document-action="delete">Delete</button>':''}</div><div class="document-grid"><div class="document-list">${collections[mode].map(r=>`<button class="document-choice ${item?.id===r.id?'active':''}" data-document-select="${E(r.id)}"><strong>${E(r.name)}</strong><small>${E(r.description)}</small></button>`).join('')||'<p>No saved entries yet.</p>'}</div><section>${item?`<form id="documentForm" class="document-fields"><label>${note?'Note title':'Template name'}<input id="documentName" ${locked?'disabled':''} value="${E(name)}" maxlength="150" required></label><label>${note?'Summary (optional)':'Description (optional)'}<input id="documentDescription" ${locked?'disabled':''} value="${E(description)}" maxlength="1000"></label><div class="row"><button class="primary" type="submit" ${busy||HTInline.hasDraft(proxyId())?'disabled':''}>${busy?'Saving…':note?'Save note':'Save template'}</button><button class="secondary" type="button" data-document-action="cancel">Cancel changes</button><span class="muted">${isNew?'Not saved yet':item.updated?'Saved '+new Date(item.updated).toLocaleString():''}</span></div></form><p class="muted">Use Edit content below to write and format the text, including tables. Save content saves the text, name and description together.</p>${HTInline.markup(current(),true,ctx.bodyHTML(current()))}`:'<p>Select an entry, or create one.</p>'}</section></div>`;
 const form=$('#documentForm');if(item&&form)form.onsubmit=async event=>{event.preventDefault();if(busy)return;if(HTInline.hasDraft(proxyId())){ctx.toast('Use Save content to save your text and details together.');return}try{busy=true;ctx.render();await save(item.body,item.bodyFormat);await ctx.refresh();ctx.toast(note?'Note saved.':'Template saved.')}catch(error){ctx.toast(error.message)}finally{busy=false;ctx.render()}};
}
async function save(body,bodyFormat,expectedContent){
 if(!item)throw Error('Choose an entry.');
 const response=await ctx.api('/api/'+mode+'/save',{id:item.id,name,description,body,bodyFormat,expectedVersion:isNew?null:item.version,...(expectedContent?{expectedContent}:{})});
 item=response.template;name=item.name;description=item.description;isNew=false;loaded=false;return response;
}
async function saveContent(data){if(!item||data.id!==proxyId())throw Error('The editing page changed. Copy your draft before reopening it.');return save(data.body,'html',data.expected)}
function mount(active){
 if(!ctx.editor()){discard();select(null);collections.templates=[];collections.notes=[];loaded=false}
 $('#documentPage').hidden=!active;
 if(active)render();else $('#documentBody').innerHTML='';
}
function picker(){return collections.templates.map(t=>`<option value="${E(t.id)}">${E(t.name)}</option>`).join('')}
function get(id){return collections.templates.find(t=>t.id===id)}
function init(context){
 ctx=context;
 document.querySelector('main').insertAdjacentHTML('beforeend','<section id="documentPage" class="content workspace-page" hidden><button class="back" data-workspace-back>← Back to Workspace</button><div class="eyebrow">Workspace</div><h1 id="documentPageTitle">Article templates</h1><div class="panel" id="documentBody"></div></section>');
 document.addEventListener('input',event=>{if(event.target.id==='documentName')name=event.target.value;if(event.target.id==='documentDescription')description=event.target.value});
 document.addEventListener('click',async event=>{
  try{
   if(event.target.id==='openTemplates'){await open('templates');return}if(event.target.id==='openNotes'){await open('notes');return}
   const source=event.target.closest?.('[data-save-template]');if(source){if(HTInline.hasDraft(source.dataset.saveTemplate)){ctx.toast('Save or cancel the article draft before making a template.');return}await open('templates',ctx.resources().find(r=>r.id===source.dataset.saveTemplate));return}
   if(!ctx.editor()||!event.target.closest?.('#documentPage')||busy||HTInline.isSaving(proxyId()))return;
   const chosen=event.target.closest('[data-document-select]');if(chosen){if(!canLeave())return;select(collections[mode].find(r=>r.id===chosen.dataset.documentSelect));ctx.render();return}
   const button=event.target.closest('[data-document-action]');if(!button)return;
   const action=button.dataset.documentAction;
   if(action==='new'||action==='duplicate'){
    const source=action==='duplicate'?item:null;if(!canLeave())return;
    item={id:uid(),name:source?(source.name+' copy').slice(0,150):mode==='notes'?'Untitled note':'Untitled template',description:source?.description||'',body:source?.body||'<p><br></p>',bodyFormat:source?.bodyFormat||'html'};name=item.name;description=item.description;isNew=true;ctx.render();return;
   }
   if(action==='cancel'){if(!canLeave())return;select(collections[mode].find(r=>r.id===item?.id)||collections[mode][0]);ctx.render();return}
   if(action==='delete'&&item&&!isNew){
    if(!confirm('Permanently delete this '+(mode==='notes'?'planning note':'template')+' and discard its unsaved changes? Published reference articles are unaffected.'))return;
    busy=true;await ctx.api('/api/'+mode+'/delete',{id:item.id,expectedVersion:item.version});discard();select(null);loaded=false;await ctx.refresh();select(collections[mode][0]);busy=false;ctx.render();ctx.toast('Deleted.');
   }
  }catch(error){busy=false;ctx.toast(error.message);ctx.render()}
 });
 window.addEventListener('beforeunload',event=>{if(dirty()){event.preventDefault();event.returnValue=''}});
}
return {init,open,render,mount,current,canLeave,saveContent,setItems,ensureLoaded,picker,get};
})();
