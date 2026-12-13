/* Editor-only recovery for removed resources. */
window.HTTrash=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ctx,items=[],query='',busy=false,loadToken=0;
const $=s=>document.querySelector(s);
function init(context){
 ctx=context;
 document.querySelector('main').insertAdjacentHTML('beforeend','<section id="trashPage" class="content workspace-page" hidden><button class="back" data-workspace-back>← Back to Workspace</button><div class="eyebrow">Workspace</div><h1>Trash</h1><div class="panel trash-body" id="trashBody"></div></section>');
 document.addEventListener('click',async event=>{
  if(event.target.id==='openTrash'){await open();return}
  if(!event.target.closest('#trashPage')||!ctx.editor())return;
  const button=event.target.closest('[data-trash-action]');if(!button||busy)return;
  if(button.dataset.trashAction==='reload'){await load();return}
  const item=items.find(r=>r.id===button.dataset.id);if(!item)return;
  const purge=button.dataset.trashAction==='purge';
  if(purge&&!confirm('Permanently delete “'+item.title+'”, its attachment and its connections? This cannot be undone.'))return;
  busy=true;button.disabled=true;
  try{
   await ctx.api(purge?'/api/trash/purge':'/api/trash/restore',{id:item.id});
   await ctx.refresh();await load();ctx.toast(purge?'Permanently deleted.':'Resource restored, including its attachment and available connections.');
  }catch(error){ctx.toast(error.message)}finally{busy=false;if(button.isConnected)button.disabled=false}
 });
 document.addEventListener('input',event=>{if(event.target.id==='trashSearch'){query=event.target.value;drawItems()}});
}
async function open(){
 if(!ctx.editor()){ctx.toast('Sign in to view Trash.');return}
 if(ctx.navigate('trash')===false)return;query='';await load();
}
async function load(){
 if(!ctx.editor()||!ctx.isActive())return;
 const token=++loadToken,scroll=window.scrollY||0;
 $('#trashBody').innerHTML='<p class="muted">Loading Trash…</p>';
 try{
  const data=await ctx.api('/api/trash');
  if(token!==loadToken||!ctx.editor()||!ctx.isActive())return;
  items=data.resources;
  $('#trashBody').innerHTML='<p class="muted">Restore an entry to return it to the library with its attachment, annotations, date and equipment links. Direct connections reappear when both resources are active. Nothing is automatically emptied.</p><label class="trash-search">Search Trash<input id="trashSearch" placeholder="Search titles, types, equipment models or tags…"></label><div class="section-head"><span id="trashCount" class="muted"></span><button class="subtle" data-trash-action="reload">Refresh</button></div><div id="trashItems"></div>';
  $('#trashSearch').value=query;drawItems();window.scrollTo?.(0,scroll);
 }catch(error){if(token!==loadToken||!ctx.editor()||!ctx.isActive())return;$('#trashBody').innerHTML=`<p class="error">${E(error.message)}</p><button class="secondary" data-trash-action="reload">Try again</button>`}
}
function drawItems(){
 const all=[...ctx.resources(),...items],term=query.toLowerCase();
 const shown=items.filter(r=>[HTLibrary.resourceLabel(r,ctx.config(),all),...(r.tags||[])].join(' ').toLowerCase().includes(term));
 $('#trashCount').textContent=shown.length+' of '+items.length+' entries';
 $('#trashItems').innerHTML=shown.map(r=>`<article class="trash-item"><div class="trash-description"><h3>${E(r.title)}</h3><small class="lm-resource-meta">${E(HTLibrary.resourceMeta(r,ctx.config(),all))}</small><p class="muted">Moved to Trash: ${E(new Date(r.deletedAt).toLocaleString())}</p>${r.file?`<a href="${E(r.file.url)}" target="_blank" rel="noopener">View attachment: ${E(r.file.name)} ↗</a>`:''}</div><div class="row"><button class="primary" data-trash-action="restore" data-id="${E(r.id)}">Restore</button><button class="secondary danger" data-trash-action="purge" data-id="${E(r.id)}">Delete permanently</button></div></article>`).join('')||`<div class="empty"><h3>${items.length?'No matching entries.':'Trash is empty.'}</h3><p class="muted">${items.length?'Try another search.':'Entries you remove from the library will appear here.'}</p></div>`;
}
return {init,open,mount(){if(!ctx.editor()){loadToken++;items=[];$('#trashBody').innerHTML=''}}};
})();
