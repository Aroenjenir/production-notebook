/* Print the saved resource, including every rack view, independently of edit drafts. */
window.HTPrint=(()=>{
'use strict';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ctx,key='',oldTitle=null,busy=false;
function metadata(label,value){return value?`<div><dt>${E(label)}</dt><dd>${E(value)}</dd></div>`:''}
function markup(r,now=new Date()){
 const config=ctx.config(),prefs=config.printOptions||{},kind=ctx.kind(r.type),definition=config.types.find(t=>t.id===r.type);
 let content=`<div class="article ${['markdown','html'].includes(r.bodyFormat)?'formatted':''}">${ctx.bodyHTML(r)}</div>`;
 if(kind==='image')content+=ctx.photos(r).filter(p=>p.file).map(photo=>`<section class="print-photo"><h2>${E(photo.title)}</h2><figure><div class="print-stage"><img src="${E(photo.file.url)}" alt="${E(photo.title)}">${photo.pins.map((p,i)=>`<span class="print-pin" style="left:${p.x*100}%;top:${p.y*100}%">${i+1}</span>`).join('')}</div><figcaption>${E(photo.title)}</figcaption></figure>${photo.pins.length?`<ol class="print-notes">${photo.pins.map(p=>`<li><strong>${E(p.label)}</strong>${p.equipment?` <span>(${E(p.equipment)})</span>`:''}${p.note?`<div>${E(p.note)}</div>`:''}</li>`).join('')}</ol>`:'<p>No annotations.</p>'}</section>`).join('');
 else if(kind==='video')content=`<section class="print-video"><h2>Video reference</h2><p>${E(r.title)}</p><p><a href="${E(ctx.watchURL(r))}">${E(ctx.watchURL(r))}</a></p>${r.start?`<p>Starts at ${E(r.start)} seconds.</p>`:''}</section>`+content;
 else if(r.file)content+=r.file.mime.startsWith('image/')?`<figure><div class="print-stage"><img src="${E(r.file.url)}" alt="${E(r.file.name)}"></div><figcaption>${E(r.file.name)}</figcaption></figure>`:`<section class="print-attachment"><h2>Attachment</h2><p>${E(r.file.name)}</p><p>${r.file.mime==='application/pdf'?'Print the manufacturer PDF separately using its PDF viewer.':'The attached file is available from the online entry.'}</p></section>`;
 return `<div class="print-brand">${E(config.identity?.name||'Dylan’s Production Notebook')}</div><div class="print-type">${E(definition?.label||r.type)}</div><h1>${E(r.title)}</h1>${r.summary?`<p class="print-summary">${E(r.summary)}</p>`:''}<dl class="print-metadata">${prefs.referenceDate===false?'':metadata('Reference date',ctx.date(r.resourceDate))}${prefs.updated===false?'':metadata('Last updated',ctx.date(r.updated))}${prefs.equipment===false?'':metadata('Equipment models',(r.equipment||[]).join(', '))}${prefs.categories===false?'':metadata('Categories',(r.categories||[]).map(id=>config.categories.find(c=>c.id===id)?.label||id).join(', '))}${prefs.tags===false?'':metadata('Tags',(r.tags||[]).join(', '))}${(prefs.custom===false?[]:definition?.fields||[]).map(f=>metadata(f.label,r.custom?.[f.id])).join('')}</dl>${prefs.printedOn===false?'':`<p class="print-stamp">Printed on <time data-print-time datetime="${E(now.toISOString())}">${E(now.toLocaleString())}</time> · Reference copy; check the notebook for updates.</p>`}${content}`;
}
function fit(img){if(!img.naturalWidth||!img.naturalHeight)return;img.parentElement.style.width=`min(100%, ${200*img.naturalWidth/img.naturalHeight}mm)`}
function prepare(){
 const r=ctx.resource(),root=document.querySelector('#printResource');if(!root)return;
 document.body.classList.toggle('print-resource',!!r);
 if(!r){root.innerHTML='';key='';return}
 const next=JSON.stringify([r,ctx.config()]);
 if(next!==key){root.innerHTML=markup(r);key=next;for(const img of root.querySelectorAll('img')){img.addEventListener('load',()=>fit(img),{once:true});if(img.complete)fit(img)}}
 const stamp=root.querySelector('[data-print-time]'),now=new Date();if(stamp){stamp.dateTime=now.toISOString();stamp.textContent=now.toLocaleString()}
}
function restoreTitle(){if(oldTitle!==null){document.title=oldTitle;oldTitle=null}}
async function print(){
 if(busy||!ctx.resource())return;busy=true;const button=document.querySelector('#printResourceButton');if(button)button.disabled=true;
 try{
  prepare();const preparedKey=key;const images=[...document.querySelectorAll('#printResource img')];
  await Promise.all(images.map(img=>img.complete?Promise.resolve():new Promise(resolve=>{let timer;const done=()=>{clearTimeout(timer);img.removeEventListener('load',done);img.removeEventListener('error',done);resolve()};img.addEventListener('load',done);img.addEventListener('error',done);timer=setTimeout(done,15000)})));
  if(key!==preparedKey||!ctx.resource()){ctx.toast('The entry changed while preparing to print. Try again from the entry you want.');return}
  if(images.some(img=>!img.complete||!img.naturalWidth)){ctx.toast('A photo could not load. Check the entry and try printing again.');return}
  images.forEach(fit);oldTitle=document.title;document.title=ctx.resource().title+' — '+(ctx.config().identity?.name||'Production Notebook');window.print();
 }catch(error){ctx.toast('Could not open printing. '+error.message)}finally{restoreTitle();busy=false;if(button)button.disabled=false}
}
function init(context){ctx=context;document.addEventListener('click',event=>{if(event.target.closest?.('#printResourceButton'))return print()});window.addEventListener('beforeprint',prepare);window.addEventListener('afterprint',restoreTitle)}
return {init,mount:prepare,markup};
})();
