/* Read-only attachment previews. Spreadsheet code and formulas never execute. */
window.HTSheets=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ctx,generation=0;const views=new Map(),cache=new Map();
function supported(r){return /\.(xlsx|csv)$/i.test(r?.file?.name||'')}
function markup(r){return `<section class="sheet-viewer" id="spreadsheetViewer" data-resource="${E(r.id)}"><div class="section-head"><h3>${E(r.file.name)}</h3><a class="secondary" href="${E(r.file.url)}" download>Download original ↓</a></div><p class="muted">Read-only preview. Formula results come from the saved workbook; calculations are not run.</p><div id="sheetContent" aria-live="polite">Loading spreadsheet…</div></section>`}
function view(id){if(!views.has(id))views.set(id,{sheet:0,offset:0});return views.get(id)}
function current(root,rid){return document.querySelector('#spreadsheetViewer')===root&&ctx.resource()?.id===rid}
function draw(data){return `<div class="row sheet-tabs" role="group" aria-label="Workbook sheets">${data.sheets.map(sheet=>`<button class="${sheet.index===data.sheetIndex?'primary':'secondary'}" data-sheet-index="${sheet.index}" aria-pressed="${sheet.index===data.sheetIndex}">${E(sheet.name)}</button>`).join('')}</div>${data.warnings.map(w=>`<p class="notice">${E(w)}</p>`).join('')}<div class="row sheet-pagination"><button class="secondary" data-sheet-page="previous" ${data.offset?'':'disabled'}>Previous</button><span>${data.rows.length?`${data.offset+1}–${data.offset+data.rows.length} of ${data.totalRows} stored rows`:'No data rows'}</span><button class="secondary" data-sheet-page="next" ${data.hasNext?'':'disabled'}>Next</button></div><div class="sheet-grid" tabindex="0" aria-label="${E(data.sheetName)} spreadsheet"><table><thead><tr><th scope="col" aria-label="Row number">#</th>${data.columns.map(label=>`<th scope="col">${E(label)}</th>`).join('')}</tr></thead><tbody>${data.rows.map(row=>`<tr><th scope="row">${E(row.number)}</th>${row.cells.map(value=>`<td>${E(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
async function load(){
 const root=document.querySelector('#spreadsheetViewer'),r=ctx.resource();if(!root||!supported(r))return;
 const state=view(r.id),token=++generation,key=r.id+':'+state.sheet+':'+state.offset;document.querySelector('#sheetContent').textContent='Loading spreadsheet…';
 try{const data=cache.get(key)||await ctx.api('/api/spreadsheets/'+encodeURIComponent(r.id)+'?sheet='+state.sheet+'&offset='+state.offset);if(token!==generation||!current(root,r.id))return;cache.set(key,data);document.querySelector('#sheetContent').innerHTML=draw(data)}
 catch(error){if(token===generation&&current(root,r.id))document.querySelector('#sheetContent').innerHTML=`<p class="error" role="alert">${E(error.message)}</p><button class="secondary" data-sheet-retry>Try again</button><p class="muted">You can still download the original file.</p>`}
}
function init(context){ctx=context;document.addEventListener('click',async event=>{
 const sheet=event.target.closest?.('[data-sheet-index]'),page=event.target.closest?.('[data-sheet-page]'),retry=event.target.closest?.('[data-sheet-retry]');if(!sheet&&!page&&!retry)return;
 const r=ctx.resource();if(!supported(r))return;const state=view(r.id);
 if(sheet){state.sheet=Number(sheet.dataset.sheetIndex);state.offset=0}if(page)state.offset=Math.max(0,state.offset+(page.dataset.sheetPage==='next'?200:-200));await load();
})}
return {init,markup,supported,mount(){if(document.querySelector('#spreadsheetViewer'))load()},clear(){generation++;cache.clear();views.clear()},draw};
})();
