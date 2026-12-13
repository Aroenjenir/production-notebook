/* Editor-only article history. Restore changes text, never resource files or metadata. */
window.HTHistory=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);let ctx,state=null,generation=0,previewRequest=0;
function timestamp(value){return new Date(value).toLocaleString()}
function draw(){
 if(!state)return;
 const s=state;$('#historyTitle').textContent='History — '+s.title;
 $('#historyBody').innerHTML=`<p class="muted">Article text and formatting only. Restoring keeps the current text in history; photos, annotations, attachments and resource details stay intact.</p>${s.error?`<p class="error" role="alert">${E(s.error)}</p>`:''}<div class="history-grid"><div class="history-list" aria-label="Saved versions">${s.versions.map(v=>`<button class="history-version ${s.selected===v.versionId?'active':''}" data-history-version="${E(v.versionId)}" ${s.restoring?'disabled':''}><strong>${E(timestamp(v.savedAt))}</strong><small>${E(v.reason)}${s.currentVersionId===v.versionId?' · Current':''}</small></button>`).join('')||'<p>No saved versions.</p>'}</div><section><div class="row history-actions">${s.selected?`<button class="primary" data-history-restore ${!s.preview||s.restoring||s.selected===s.currentVersionId?'disabled':''}>${s.restoring?'Restoring…':'Restore this version'}</button>`:''}<span class="muted">${s.selected===s.currentVersionId?'Current saved content':''}</span></div><div id="historyPreview" class="article ${s.preview?.bodyFormat==='plain'?'':'formatted'}">${s.preview?ctx.bodyHTML(s.preview):'Select a version to preview.'}</div></section></div>`;
}
async function select(versionId){
 if(!state||state.restoring)return;const current=state,token=++previewRequest;current.selected=versionId;current.preview=null;current.error='';draw();
 try{const version=await ctx.api('/api/history/'+encodeURIComponent(current.id)+'/'+encodeURIComponent(versionId));if(state!==current||token!==previewRequest)return;current.preview=version;draw()}
 catch(error){if(state===current&&token===previewRequest){current.error=error.message;draw()}}
}
async function open(id){
 if(!ctx.editor())return;const resource=ctx.resources().find(r=>r.id===id);if(!resource)return;
 const token=++generation;state=null;previewRequest++;$('#historyTitle').textContent='History — '+resource.title;$('#historyBody').textContent='Loading saved versions…';$('#historyDialog').showModal();
 try{const data=await ctx.api('/api/history/'+encodeURIComponent(id));if(token!==generation||!ctx.editor())return;state={...data,id,title:resource.title,selected:null,preview:null,restoring:false,error:''};draw();if(data.versions.length)await select(data.versions[0].versionId)}
 catch(error){if(token===generation)$('#historyBody').textContent=error.message}
}
function mount(){if(!ctx.editor()){state=null;generation++;previewRequest++;$('#historyDialog').close()}}
function init(context){
 ctx=context;
 document.addEventListener('click',async event=>{
  const opener=event.target.closest?.('[data-history-open]');if(opener){await open(opener.dataset.historyOpen);return}
  if(!ctx.editor())return;
  const version=event.target.closest?.('[data-history-version]');if(version){await select(version.dataset.historyVersion);return}
  const restore=event.target.closest?.('[data-history-restore]');if(!restore||!state||state.restoring||!state.preview||state.selected===state.currentVersionId)return;
  if(ctx.hasDraft(state.id)){ctx.toast('Save or cancel this article’s content draft before restoring a version.');return}
  if(!confirm('Restore this article version? The current text will remain available in History.'))return;
  const current=state;current.restoring=true;current.error='';draw();
  try{
   await ctx.api('/api/history/restore',{id:current.id,versionId:current.selected,expected:current.current});
   state=null;generation++;previewRequest++;$('#historyDialog').close();
   try{await ctx.refresh();ctx.toast('Article version restored.')}catch{ctx.toast('Version restored. Reload the page to refresh the article.')}
  }catch(error){if(state===current){current.restoring=false;current.error=error.message;draw()}}
 });
 $('#historyDialog').addEventListener('close',()=>{state=null;generation++;previewRequest++});
}
return {init,mount,open};
})();
