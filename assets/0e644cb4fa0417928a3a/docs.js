/* DOCX previews use safe HTML produced locally by the server, with no cloud document service. */
window.HTDocs=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ctx,generation=0,cached=null;
function supported(r){return /\.docx$/i.test(r?.file?.name||'')}
function markup(r){return `<section id="docxViewer"><div class="section-head"><h3>${E(r.file.name)}</h3><a class="secondary" href="${E(r.file.url)}" download>Download original ↓</a></div><p class="muted docx-help">Read-only preview. Page layout and complex Word formatting may differ from the original.</p><div id="docxContent" aria-live="polite">Loading document…</div></section>`}
async function load(){
 const root=document.querySelector('#docxViewer'),r=ctx.resource();if(!root||!supported(r))return;const token=++generation;
 document.querySelector('#docxContent').textContent='Loading document…';
 try{const data=cached?.id===r.id?cached.data:await ctx.api('/api/documents/'+encodeURIComponent(r.id));if(token!==generation||document.querySelector('#docxViewer')!==root||ctx.resource()?.id!==r.id)return;cached={id:r.id,data};document.querySelector('#docxContent').innerHTML=data.warnings.map(w=>`<p class="notice">${E(w)}</p>`).join('')+`<div class="docx-document">${data.html||'<p>This document has no visible text.</p>'}</div>`}
 catch(error){if(token===generation&&document.querySelector('#docxViewer')===root&&ctx.resource()?.id===r.id)document.querySelector('#docxContent').innerHTML=`<p class="error" role="alert">${E(error.message)}</p><button class="secondary" data-docx-retry>Try again</button><p class="muted">You can still download the original document.</p>`}
}
function init(context){ctx=context;document.addEventListener('click',event=>{if(event.target.closest?.('[data-docx-retry]'))return load()})}
return {init,supported,markup,mount:load,clear(){generation++;cached=null}};
})();
