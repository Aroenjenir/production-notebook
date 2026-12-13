/* Full-width photo display. Each photo has its own fixed annotation positions. */
window.HTImages=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function markup(r,editor,placing,selected){
 return `${editor?`<p><button id="place" class="${placing?'primary':'secondary'}">${placing?'Click image to place a pin':'＋ Add annotation'}</button></p>`:''}<div class="stage ${placing?'placing':''}" id="stage"><img src="${E(r.file.url)}" alt="${E(r.title)}" draggable="false">${(r.pins||[]).map((p,i)=>`<button class="pin ${selected===p.id?'selected':''}" data-pin="${E(p.id)}" aria-label="Annotation ${i+1}: ${E(p.label)}" title="${E(p.label)}" style="left:${p.x*100}%;top:${p.y*100}%">${i+1}</button>`).join('')}</div>`;
}
return {init(){},mount(){},markup};
})();
