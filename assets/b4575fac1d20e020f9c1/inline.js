/* Visual article editing on the resource page, using the browser's editing surface. */
window.HTInline=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const drafts=new Map();let ctx,pendingTableRange=null;
const commands=[['formatBlock:h2','Heading'],['formatBlock:h3','Subheading'],['formatBlock:p','Paragraph'],['bold','Bold'],['italic','Italic'],['insertUnorderedList','• List'],['insertOrderedList','1. List'],['link','Link'],['unlink','Unlink'],['formatBlock:pre','Code block'],['undo','Undo'],['redo','Redo']];
const tableCommands=[['insert','Insert table'],['row-above','Row above'],['row-below','Row below'],['col-left','Column left'],['col-right','Column right'],['delete-row','Delete row'],['delete-col','Delete column'],['header','Toggle header row'],['remove','Remove table']];
function markup(r,editor,rendered){
 const d=editor?drafts.get(r.id):null;
 if(!d)return `${editor?'<p><button class="secondary" data-content-action="edit">Edit content</button></p>':''}<div class="article ${r.bodyFormat==='plain'||!r.bodyFormat?'':'formatted'}">${rendered}</div>`;
 return `<div class="inline-controls"><div class="row"><strong>Editing content</strong><button class="primary" data-content-action="save" ${d.saving?'disabled':''}>${d.saving?'Saving…':'Save content'}</button><button class="secondary" data-content-action="cancel" ${d.saving?'disabled':''}>Cancel</button></div><p class="muted" role="status">${E(d.error||'Changes are private until saved. Drafts stay here while you browse; save before closing this tab.')}</p><div class="row inline-toolbar" role="toolbar" aria-label="Article formatting">${commands.map(([command,label])=>`<button type="button" class="secondary" data-content-command="${command}" ${d.saving?'disabled':''}>${label}</button>`).join('')}</div><div class="row inline-toolbar inline-table-tools" role="toolbar" aria-label="Table editing">${tableCommands.map(([action,label])=>`<button type="button" class="secondary" data-table-action="${action}" ${d.saving?'disabled':''}>${label}</button>`).join('')}</div><div id="tableInsertPanel" class="inline-table-insert" hidden><label>Rows, including header<input id="tableRowCount" type="number" min="1" max="50" value="3"></label><label>Columns<input id="tableColumnCount" type="number" min="1" max="12" value="3"></label><label><input id="tableHasHeader" type="checkbox" checked>Header row</label><button type="button" class="primary" data-table-action="create">Insert</button><button type="button" class="secondary" data-table-action="cancel">Cancel table</button></div><p class="table-help muted">Click a table cell before using row or column controls. Tab moves between cells.</p></div><div id="inlineContent" class="article formatted inline-content" contenteditable="${!d.saving}" role="textbox" aria-label="Article content" aria-multiline="true" spellcheck="true">${d.html}</div>`;
}
function capture(){const r=ctx.resource(),d=r&&drafts.get(r.id),el=document.querySelector('#inlineContent');if(d&&el)d.html=el.innerHTML;return {r,d,el}}
function tableMarkup(grid,header){
 const row=(cells,index)=>'<tr>'+cells.map(content=>{const tag=header&&index===0?'th':'td';return '<'+tag+(tag==='th'?' scope="col"':'')+'>'+(content||'<br>')+'</'+tag+'>'}).join('')+'</tr>';
 return '<table>'+(header?'<thead>'+row(grid[0],0)+'</thead>':'')+'<tbody>'+grid.slice(header?1:0).map((cells,index)=>row(cells,index+(header?1:0))).join('')+'</tbody></table>';
}
function changeTable(original,header,action,row,column){
 if(!original.length||!original[0].length)throw Error('Choose a table cell first.');
 const width=Math.max(...original.map(cells=>cells.length)),grid=original.map(cells=>Array.from({length:width},(_,index)=>cells[index]||'<br>'));
 row=Math.max(0,Math.min(row,grid.length-1));column=Math.max(0,Math.min(column,width-1));
 if(action==='row-above'||action==='row-below'){
  if(grid.length>=50)throw Error('A table can contain up to 50 rows.');row+=action==='row-below'?1:0;grid.splice(row,0,Array(width).fill('<br>'));
 }else if(action==='col-left'||action==='col-right'){
  if(width>=12)throw Error('A table can contain up to 12 columns.');column+=action==='col-right'?1:0;for(const cells of grid)cells.splice(column,0,'<br>');
 }else if(action==='delete-row'){if(grid.length===1)return {remove:true};grid.splice(row,1);row=Math.min(row,grid.length-1)}
 else if(action==='delete-col'){if(width===1)return {remove:true};for(const cells of grid)cells.splice(column,1);column=Math.min(column,width-2)}
 else if(action==='header')header=!header;
 else if(action==='remove')return {remove:true};
 else throw Error('Choose a table editing action.');
 return {grid,header,row,column,remove:false};
}
function rangeIn(el){const selection=window.getSelection();if(!selection.rangeCount)return null;const range=selection.getRangeAt(0);return el.contains(range.commonAncestorContainer)?range:null}
function elementAt(node){return node?.nodeType===1?node:node?.parentElement}
function cellAt(el){const range=rangeIn(el),cell=range&&elementAt(range.startContainer)?.closest('td,th');return cell&&el.contains(cell)?cell:null}
function focusCell(cell){if(!cell)return;const range=document.createRange();range.selectNodeContents(cell);range.collapse(true);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range)}
function tableAction(action,tabAppend=false){
 const {d,el}=capture();if(!d||d.saving||!el)return;
 const panel=document.querySelector('#tableInsertPanel');
 if(action==='cancel'){panel.hidden=true;el.focus();return}
 if(action==='insert'){
  pendingTableRange=rangeIn(el)?.cloneRange()||null;panel.hidden=false;document.querySelector('#tableRowCount').focus();return;
 }
 if(action==='create'){
  const rows=Number(document.querySelector('#tableRowCount').value),cols=Number(document.querySelector('#tableColumnCount').value),header=document.querySelector('#tableHasHeader').checked;
  if(!Number.isInteger(rows)||!Number.isInteger(cols)||rows<1||rows>50||cols<1||cols>12)throw Error('Choose 1–50 rows and 1–12 columns.');
  const range=pendingTableRange&&el.contains(pendingTableRange.commonAncestorContainer)?pendingTableRange:document.createRange();
  if(!pendingTableRange||!el.contains(range.commonAncestorContainer))range.selectNodeContents(el);
  if(elementAt(range.startContainer)?.closest('table'))throw Error('Place the cursor outside the table to insert another table.');
  range.collapse(false);el.focus();const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  if(!document.execCommand('insertHTML',false,tableMarkup(Array.from({length:rows},()=>Array(cols).fill('<br>')),header)+'<p><br></p>'))throw Error('The browser could not insert a table at this position.');
  pendingTableRange=null;panel.hidden=true;capture();return;
 }
 const cell=cellAt(el);if(!cell)throw Error('Click a table cell first.');
 const table=cell.closest('table'),rows=[...table.rows],row=rows.indexOf(cell.parentElement),column=[...cell.parentElement.cells].indexOf(cell),index=[...el.querySelectorAll('table')].indexOf(table);
 const grid=rows.map(tr=>[...tr.cells].map(td=>td.innerHTML)),header=[...rows[0].cells].every(td=>td.tagName==='TH'),next=changeTable(grid,header,action,row,column);
 if(next.remove&&!confirm('Remove this table and its contents?'))return;
 const range=document.createRange();range.selectNode(table);el.focus();const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
 if(!document.execCommand('insertHTML',false,next.remove?'<p><br></p>':tableMarkup(next.grid,next.header)))throw Error('The browser could not update this table.');
 if(!next.remove)focusCell(el.querySelectorAll('table')[index]?.rows[next.row]?.cells[tabAppend?0:next.column]);capture();
}
function mount(){const el=document.querySelector('#inlineContent');if(!el)return;el.addEventListener('input',capture);el.addEventListener('paste',event=>{event.preventDefault();document.execCommand('insertText',false,event.clipboardData.getData('text/plain'));capture()});el.addEventListener('drop',event=>event.preventDefault());el.addEventListener('keydown',event=>{
 if(event.key!=='Tab')return;const cell=cellAt(el);if(!cell)return;const table=cell.closest('table'),cells=[...table.rows].flatMap(row=>[...row.cells]),index=cells.indexOf(cell),next=cells[index+(event.shiftKey?-1:1)];
 if(next){event.preventDefault();focusCell(next)}else if(!event.shiftKey&&table.rows.length<50){event.preventDefault();try{tableAction('row-below',true)}catch(error){ctx.toast(error.message)}}
 })}
function init(context){
 ctx=context;
 document.addEventListener('mousedown',event=>{if(event.target.closest?.('[data-content-command]')||event.target.closest?.('[data-table-action]'))event.preventDefault()});
 document.addEventListener('click',async event=>{
  if(event.target.closest?.('#inlineContent a')){event.preventDefault();return}
  const tableButton=event.target.closest?.('[data-table-action]');if(tableButton){try{tableAction(tableButton.dataset.tableAction)}catch(error){ctx.toast(error.message)}return}
  const command=event.target.closest?.('[data-content-command]');
  if(command){
   const {d,el}=capture();if(!d||d.saving||!el)return;
   const selection=window.getSelection(),range=selection.rangeCount?selection.getRangeAt(0):null;
   if(!range||!el.contains(range.commonAncestorContainer)){ctx.toast('Place the cursor in the article or select some text first.');return}
   const saved=range.cloneRange();let [name,value]=command.dataset.contentCommand.split(':');
   if(name==='link'){value=prompt('HTTP/HTTPS link address:','https://');if(value===null)return;if(!/^https?:\/\/[^\s<>"']+$/i.test(value)){ctx.toast('Enter an HTTP/HTTPS link.');return}name='createLink'}
   el.focus();selection.removeAllRanges();selection.addRange(saved);document.execCommand(name,false,value||null);capture();return;
  }
  const action=event.target.closest?.('[data-content-action]');if(!action)return;
  const {r,d}=capture();if(!r)return;
  if(action.dataset.contentAction==='edit'){
   pendingTableRange=null;
   if(!d)drafts.set(r.id,{html:r.bodyFormat==='html'?r.body:r.bodyFormat==='markdown'?HTCMS.markdown(r.body):r.body.split('\n').map(line=>'<p>'+(E(line)||'<br>')+'</p>').join(''),expected:{body:r.body,bodyFormat:r.bodyFormat||'plain'},saving:false,error:''});
   ctx.render();document.querySelector('#inlineContent')?.focus();return;
  }
  if(!d||d.saving)return;
  if(action.dataset.contentAction==='cancel'){
   if(!confirm('Discard your unsaved content changes?'))return;drafts.delete(r.id);ctx.render();return;
  }
  if(action.dataset.contentAction==='save'){
   d.saving=true;d.error='';ctx.render();
   try{await ctx.api('/api/content',{id:r.id,body:d.html,expected:d.expected});drafts.delete(r.id);try{await ctx.refresh();ctx.toast('Content saved.')}catch{ctx.render();ctx.toast('Content saved. Reload the page to refresh the displayed article.')}}
   catch(error){d.saving=false;d.error=error.message;drafts.set(r.id,d);ctx.render();ctx.toast(error.message)}
  }
 });
 window.addEventListener('beforeunload',event=>{if(drafts.size){capture();event.preventDefault();event.returnValue=''}});
}
return {init,markup,mount,tableMarkup,changeTable,discard:id=>drafts.delete(id),isSaving:id=>!!drafts.get(id)?.saving,hasDraft:id=>drafts.has(id)};
})();
