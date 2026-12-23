
'use strict';
const {icon,sticker} = Art;
const C = PackCore, $ = selector=>document.querySelector(selector);
const storageKey = 'packly.v1.' + location.pathname.replace(/(index\.html)?$/, '');
const modal = $('#dialog'), toast = $('#toast'), pop = $('#popover');
const escapeHTML = text=>String(text).replace(/[<>"'&]/g,s=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[s]));
const esc=escapeHTML;
const btn = (action,label,svg,cls='soft',value='',size=18)=>`<button type="button" class="btn ${cls}" data-act="${action}" data-val="${esc(value)}">${svg?icon(svg,size):''}${esc(label)}</button>`;
const ib = (action,label,svg,value='',cls='',size=20)=>`<button type="button" aria-label="${esc(label)}" title="${esc(label)}" class="ib ${cls}" data-act="${action}" data-val="${esc(value)}">${icon(svg,size)}</button>`;
const options = (pairs,selected)=>pairs.map(([k,v])=>`<option value="${esc(k)}"${k===selected?' selected':''}>${esc(v)}</option>`).join('');
const bagChoices=()=>C.bags.map(b=>[b,b]);
const groupChoices=()=>trip().groups.map(g=>[g.id,g.name]);
const quantity = n=>n>1?`<span class="qty">×${n}</span>`:'';
const trip=()=>data.trips.find(t=>t.id===data.active);
const group=id=>trip().groups.find(g=>g.id===id);
const parentOf=id=>trip().groups.find(g=>g.items.some(i=>i.id===id));
const itemOf=id=>parentOf(id)?.items.find(i=>i.id===id);
let raw=null, data, noStorage=false, conflict=false, dirty=false, undoState,toastTimer,formAction, popAnchor;
let query='',bag='',category='',remaining=false,searchOpen=false,folded=new Set();
function warn(message){
  $('#warning').textContent=message;
  $('#warning').hidden=!message;
}
function readState() {
  try { raw=localStorage.getItem(storageKey); }
  catch { noStorage=true; warn('Storage is unavailable. Export a backup in Settings before closing this tab.'); }
  if(raw!==null) {
    try { return C.validate(JSON.parse(raw)); }
    catch { noStorage=true;warn('Saved trips could not be read. Your original data has been preserved. Changes are temporary. Import a valid backup in Settings to recover.'); }
  }
  return C.example();
}
data=readState();
const suggest=PackAssist.enabled ? PackAssist.train() : null;

function persist() {
  if(noStorage||conflict) return;
  try {
    if(localStorage.getItem(storageKey)!==raw) {
      conflict=true;
      warn('Another tab changed this planner. Export a backup of any edits here, then reload to see the saved version.');
      return;
    }
    const next=JSON.stringify(C.validate(data));
    localStorage.setItem(storageKey,next);
    raw=next;dirty=false;
    warn('');
  } catch {
    dirty=true;
    warn('Latest changes could not be saved. Export a backup in Settings before closing this tab.');
  }
}
function notify(message,before) {
  clearTimeout(toastTimer);
  undoState=before;
  toast.innerHTML=`<span>${esc(message)}</span>`+(before?btn('undo','Undo',null,'textbtn'):'');
  toast.hidden=false;
  toastTimer=setTimeout(()=>{toast.hidden=true;undoState=null;},before?7000:3100);
}
function clearView() {
  query=bag=category=''; remaining=searchOpen=false;folded.clear();
}
function change(fn,message,reset=false,undoable=true) {
  const before=undoable?C.clone(data):null;
  fn();
  if(reset)clearView();
  persist();closeAll();render();
  if(reset)window.scrollTo(0,0);
  if(message)notify(message,before);
  else {toast.hidden=true;undoState=null;}
}
// Missing graphics support must never prevent opening a saved list.
const ambience = typeof PackScenes!=='undefined' ? PackScenes.attach($('#atmosphere')) :
  {configure(){},reduced:()=>matchMedia('(prefers-reduced-motion: reduce)').matches};
function appearance() {
  const scene=trip()?.cover;
  document.documentElement.dataset.scene=scene||'';
  ambience.configure(scene,data.motion);
  document.documentElement.dataset.theme=data.theme;
  document.documentElement.classList.toggle('still',!data.motion);
  $('meta[name=theme-color]').content=data.theme==='dark'?'#142025':'#faf9f6';
}
$('#top').innerHTML=`
  <a class="brand" href="./" aria-label="Packly home"><img src="./assets/mark.svg" alt="" width="43" height="43">Packly</a>
  <nav aria-label="Planner">
    <button data-act="trips" class="nav-active">${icon('bag',19)} My trips ${icon('down',15)}</button>
    <button data-act="templates">${icon('layers',19)} Templates</button>
    <button data-act="tips">${icon('help',20)} Packing tips</button>
  </nav>
  <div class="top-actions">${btn('new','New trip','plus','ink')}${ib('settings','Settings','gear','','outlined',21)}${ib('mobile','Menu','menu','','phone')}</div>`;
function banner(t) {
  const nameSize=t.name.length>32?'tiny':t.name.length>16?'long':'';
  return `<section class="hero ${t.cover}" aria-label="Trip overview">
    <img class="scape" alt="" src="./assets/${t.cover}.webp" fetchpriority="high">
    <button type="button" class="scene-button btn glass" data-act="scenes" aria-expanded="false" aria-label="Change scene" title="Change scene">${icon('scene',18)}<span>Scene</span></button>
    <div class="hero-copy">
      <div class="countdown">${icon('plane',18)}<span id="countdown">${C.status(t)}</span></div>
      <h1 class="${nameSize}" dir="auto">${esc(t.name)}</h1>
      <div class="dates">${icon('calendar',18)}<span>${C.dateRange(t)}</span><i></i>${icon('clock',18)}<span>${C.duration(t)}</span></div>
      <div class="hero-tools">${btn('editTrip','Edit trip','pen','glass')}${btn('share','Share list','share','glass')}${ib('options','Trip options','more','','glass')}</div>
    </div>
  </section>`;
}
function sidebar(t) {
  return `<aside>
    <section class="ticket">
      <div class="summary">
        <h2>Packing progress</h2>
        <img class="case" src="./assets/case.webp" alt="">
        <strong id="percent"></strong>
        <div id="packed" aria-live="polite"></div>
        <div class="route" aria-hidden="true"><div class="track"><span></span>${icon('plane',26)}</div>${icon('pin',19)}</div>
      </div>
      <button class="toggle" data-act="unpacked" role="switch" aria-checked="${remaining}"><b><em>Show </em>unpacked only</b><span></span></button>
    </section>
    <section class="notepaper">
      <div class="notehead"><h2>Trip notes</h2>${ib('notes','Edit trip notes','pen','','',18)}</div>
      <button data-act="notes" class="scribble" dir="auto">${t.notes?esc(t.notes):'Add a reminder…'}</button>
    </section>
  </aside>`;
}
function render() {
  appearance();
  const t=trip();
  if(!t) {
    $('#main').innerHTML=`<section class="welcome"><img src="./assets/case.webp" alt=""><h1>Where to next?</h1><p>Start a packing list for your next trip.</p>${btn('new','New trip','plus','primary')}</section>`;
    return;
  }
  $('#main').innerHTML=banner(t)+`
  <div class="workspace">
    <section id="list" tabindex="-1" aria-label="Packing list">
      <div class="toolbar">
        <h2>Packing list</h2>
        ${ib('search','Search items','search','','outlined')}
        ${btn('filter','Filter','filter','outlined')}
        <button class="btn primary" type="button" data-act="add" aria-label="Add item">${icon('plus',18)}<span>Add item</span></button>
      </div>
      <div id="finder" ${searchOpen?'':'hidden'}>${icon('search',18)}<input type="search" id="query" aria-label="Search packing list" placeholder="Search items…" value="${esc(query)}" maxlength="100">${ib('closeSearch','Close search','close')}</div>
      <div id="chips"></div><div id="groups"></div>
      <div class="end-actions">${btn('addGroup','Add category','plus','outlined')}${btn('print','Print list','print','textbtn')}</div>
    </section>
    ${sidebar(t)}
  </div>`;
  drawList(); updateNumbers();
}
function itemRow(i) {
  return `<li class="item" data-key="${i.id}">
    <label><input type="checkbox" data-pack="${i.id}" ${i.packed?'checked':''}><span class="box">${icon('check',16)}</span><span class="item-name" dir="auto">${esc(i.name)}</span>${quantity(i.qty)}</label>
    <button class="bag-label" data-act="editItem" data-val="${i.id}" aria-label="Edit ${esc(i.name)}, bag ${i.bag}">${icon(i.bag==='Personal'?'personal':'bag',15)}${i.bag}</button>
    ${ib('itemMenu','Options for '+i.name,'more',i.id,'',19)}
  </li>`;
}
function drawList() {
  const filtered=query.trim() || remaining || bag || category;
  $('#chips').innerHTML=(category?btn('clearCategory',group(category)?.name,'close','chip','',15):'')+
    (bag?btn('clearBag',bag,'close','chip','',15):'')+(remaining?btn('unpacked','Unpacked only','close','chip','',15):'');
  const filterBtn=$('[data-act="filter"]');
  filterBtn.classList.toggle('selected',!!(bag||category||remaining));
  const html=trip().groups.map(g=>{
    if(category && category!==g.id)return '';
    const items=g.items.filter(i=>(!remaining||!i.packed)&&(!bag||bag===i.bag)&&C.canonical(i.name).includes(C.canonical(query)));
    if(!items.length && filtered)return '';
    const open=!folded.has(g.id);
    const {done,total}=C.progress([g]);
    return `<section class="group" data-group="${g.id}">
      <div class="group-head">
        <button class="group-title" data-act="fold" data-val="${g.id}" aria-expanded="${open}" aria-controls="items-${g.id}">
          ${sticker(g.name)}<span dir="auto">${esc(g.name)}</span><small class="tally ${done===total&&total?'complete':''}">${done}/${total}</small>
        </button>
        ${ib('groupMenu','Manage '+g.name,'more',g.id,'manage')}
        ${ib('fold','Toggle '+g.name,'down',g.id,'fold '+(open?'open':''))}
      </div>
      <div id="items-${g.id}" ${open?'':'hidden'}>
        ${items.length?`<ul>${items.map(itemRow).join('')}</ul>`:`<div class="empty-group">${btn('add','Add an item','plus','textbtn',g.id)}</div>`}
      </div>
    </section>`;
  }).join('');
  $('#groups').innerHTML=html||`<section class="empty">${icon(filtered?'search':'bag',30)}<h3>${filtered?remaining&&!C.progress(trip().groups).left?'All packed!':'No matching items':'Your packing list is empty'}</h3>${filtered?btn('clear','Clear filters',null,'soft'):btn('templates','Browse templates','layers')}</section>`;
}
function updateNumbers(bounce=false) {
  const {total,percent,done}=C.progress(trip().groups);
  $('#percent').textContent=percent+'%';
  $('#packed').textContent=`${done} of ${total} ${total===1?'item':'items'} packed`;
  $('.track').style.setProperty('--progress',percent+'%');
  $('.ticket').classList.toggle('finished',percent===100);
  if(bounce && data.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('.case').animate([{transform:'rotate(5deg)'},{transform:'translateY(-7px) rotate(-4deg)'},{transform:'rotate(5deg)'}],{duration:450});
    if(percent===100) {
      for(let n=0;n<38;n++) {
        const bit=document.createElement('i');
        bit.style.cssText='left:'+Math.random()*100+'%;background:'+['#ee5838','#228676','#fbbe50','#ff9eab'][n%4];
        $('#celebrate').append(bit);
        bit.animate([{transform:'translateY(-30px)'},{transform:`translate(${Math.random()*190-95}px,105vh) rotate(${Math.random()*730}deg)`}],{duration:1700+Math.random()*1200,delay:Math.random()*430}).finished.then(()=>bit.remove(),()=>bit.remove());
      }
    }
  }
}
// Preserve focus and animate progress in place during the most frequent action.
function mark(input) {
  const id=input.dataset.pack, row=itemOf(id), g=parentOf(id);
  row.packed=input.checked;
  persist();updateNumbers(true);
  toast.hidden=true;undoState=null;
  if(remaining) {
    const next=input.closest('li').nextElementSibling?.querySelector('input').dataset.pack;
    drawList();
    ($(`[data-pack="${next}"]`)||$('[data-act="unpacked"]')).focus({preventScroll:true});
    notify(row.name+' packed',{unpack:id});
  } else {
    const tally=$(`[data-group="${g.id}"] .tally`);
    const {done,total}=C.progress([g]);
    tally.textContent=done+'/'+total;
    tally.classList.toggle('complete',done===total);
  }
}


function hideMenu(focus=false) {
  pop.hidden=true;
  if(popAnchor) {
    popAnchor.removeAttribute('aria-expanded');
    if(focus)popAnchor.focus({preventScroll:true});
  }
  popAnchor=null;
}
function closeAll() { hideMenu(); if(modal.open)modal.close(); }
function menu(anchor,html) {
  if(!pop.hidden && anchor===popAnchor){hideMenu();return;}
  hideMenu(); pop.innerHTML=html;pop.hidden=false;
  popAnchor=anchor;anchor.setAttribute('aria-expanded','true');
  const r=anchor.getBoundingClientRect();
  const w=pop.offsetWidth, h=pop.offsetHeight;
  const y=r.bottom+6+h>innerHeight && r.top>h? r.top-h-6:r.bottom+6;
  pop.style.left=Math.max(10,Math.min(innerWidth-w-10,r.right-w))+'px';
  pop.style.top=(window.scrollY+Math.min(y,innerHeight-h-12))+'px';
  pop.querySelector('button')?.focus({preventScroll:true});
}
function show(title,html,onSubmit,submitLabel='',className='') {
  hideMenu(true);
  formAction=onSubmit;
  modal.className=className;
  modal.innerHTML=`<form id="editor">
    <div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${ib('close','Close dialog','close')}</div>
    <div class="dialog-body">${html}<p class="error" id="error" role="alert" hidden></p></div>
    ${submitLabel?`<div class="dialog-foot">${btn('close','Cancel',null,'textbtn')}<button class="btn ${className==='danger'?'red':'primary'}" type="submit">${esc(submitLabel)}</button></div>`:''}
  </form>`;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
  (modal.querySelector('[autofocus]')||modal.querySelector('.dialog-head button')).focus({preventScroll:true});
}
function error(message) {
  $('#error').textContent=message; $('#error').hidden=false;
  $('#error').scrollIntoView({block:'nearest'});
}
function confirmAction(title,text,label,fn,destructive=true) {
  show(title,`<p>${esc(text)}</p>`,fn,label,destructive?'danger':'');
}
function scenePicker(anchor) {
  const choices=Object.entries(C.covers).map(([key,name])=>{
    const selected=key===trip().cover;
    return `<button type="button" class="scene-choice" data-act="scene" data-val="${key}" aria-pressed="${selected}">
      <img src="./assets/${key}.webp" alt=""><span>${name}</span>${selected?icon('check',18):''}
    </button>`;
  }).join('');
  const motion=ambience.reduced() ? '<p>Reduced motion is on</p>' :
    btn('toggleMotion',data.motion?'Pause animations':'Play animations',data.motion?'pause':'play','menu-line');
  menu(anchor,`<div class="scene-picker">${choices}<div>${motion}</div></div>`);
}
function chooseScene(key) {
  hideMenu(true);
  if(!Object.hasOwn(C.covers,key)||key===trip().cover)return;
  const hero=$('.hero'), image=hero.querySelector('.scape');
  hero.classList.replace(trip().cover,key);
  trip().cover=key;
  image.src='./assets/'+key+'.webp';
  appearance();
  persist();
  // A pending undo shouldn't revert this later choice.
  if(undoState?.trips) {
    const previous=undoState.trips.find(t=>t.id===data.active);
    if(previous)previous.cover=key;
  }
  if(data.motion&&!ambience.reduced()&&image.animate) {
    image.animate([{opacity:.25},{opacity:1}],{duration:450,easing:'ease-out'});
  }
}
function setMotion(enabled) {
  data.motion=enabled;
  if(!enabled) {
    $('#celebrate').replaceChildren();
    document.querySelectorAll('.case,.scape').forEach(el=>el.getAnimations?.().forEach(a=>a.cancel()));
  }
  if(undoState?.version)undoState.motion=enabled;
  appearance();persist();
}
function tripsDialog() {
  show('My trips',`<div class="choices">${data.trips.map(t=>`<button type="button" class="choice" data-act="switch" data-val="${t.id}"><img alt="" src="./assets/${t.cover}.webp">
    <span><b>${esc(t.name)}</b>${t.sample?'<small>Sample trip</small>':''}<em>${C.dateRange(t)} · ${C.progress(t.groups).percent}% packed</em></span>
    ${t.id===data.active?icon('check'):''}</button>`).join('')||'<p>No trips yet.</p>'}</div>${btn('new','New trip','plus','ink wide')}`);
}
function tripDialog(edit=false,kit='city') {
  const t=edit?trip():{name:'',start:C.shift(C.localDate(),7),end:C.shift(C.localDate(),13),cover:C.kits[kit][2]};
  const dateInput=(label,name)=>`<label>${label}<input type="date" required name="${name}" min="1900-01-01" max="9999-12-31" value="${t[name]}"></label>`;
  show(edit?'Edit trip':'New trip',`
    <label>Destination or trip name<input type="text" name="name" maxlength="60" placeholder="e.g. Goa, India" required value="${esc(t.name)}" autofocus></label>
    <div class="two">${dateInput('Departure','start')}${dateInput('Return','end')}</div>
    <fieldset><legend>Cover artwork</legend><div class="covers">${Object.entries(C.covers).map(([id,text])=>`<label><input type="radio" name="cover" value="${id}" ${t.cover===id?'checked':''}><img src="./assets/${id}.webp" alt=""><span>${text}</span></label>`).join('')}</div></fieldset>
    ${edit?'<p class="hint">Editing dates keeps your existing packing list and quantities.</p>':`
    <label>Packing template<select name="kit">${options(Object.entries(C.kits).map(([k,[v]])=>[k,v]),kit)}</select></label>
    <fieldset><legend>Extra activities</legend><div class="checks">${Object.entries(C.extras).map(([k,[v]])=>`<label><input type="checkbox" name="activity" value="${k}">${v}</label>`).join('')}</div></fieldset>
    <p class="hint" id="estimate"></p>`}`,fd=>{
    const name=fd.get('name').trim(), start=fd.get('start'),end=fd.get('end'),cover=fd.get('cover');
    if(!name)return error('Enter a trip name.');
    if(!C.isDate(start)||!C.isDate(end)||end<start)return error('Choose a return date on or after departure.');
    change(()=>{
      if(edit)Object.assign(t,{name,start,end,cover,sample:false});
      else {
        const id=C.key(),groups=C.makeKit(fd.get('kit'),C.days({start,end}),fd.getAll('activity'));
        data.trips.unshift({id,name,start,end,cover,groups,notes:''});
        data.active=id;
      }
    },edit?'Trip updated':'Trip created',!edit,edit);
  },edit?'Save changes':'Create trip');
  const form=$('#editor'), {start,end}=form.elements;
  const span=C.days(t);
  const estimate=()=>{
    const len=C.days({start:start.value,end:end.value});
    if(!edit && $('#estimate')) {
      if(!Number.isFinite(len)||len<1) {$('#estimate').textContent='Check your trip dates.';return;}
      const fd=new FormData(form), {total}=C.progress(C.makeKit(fd.get('kit'),len,fd.getAll('activity')));
      $('#estimate').textContent=`${total} ${total===1?'item':'items'} for ${len} ${len===1?'day':'days'}.`+(len>7&&fd.get('kit')!=='blank'?' Includes a week of clothing between laundry days.':'');
    }
  };
  start.addEventListener('change',()=>{
    if(C.isDate(start.value)&&start.value>end.value)end.value=C.shift(start.value,Math.min(span-1,C.days({start:start.value,end:'9999-12-31'})-1));
  });
  let coverPicked=false;
  form.addEventListener('change',event=>{
    if(event.target.name==='cover')coverPicked=true;
    if(event.target.name==='kit'&&!coverPicked)form.elements.cover.value=C.kits[event.target.value][2];
    estimate();
  });
  estimate();
}
function itemDialog(id='',section='') {
  const existing=itemOf(id);
  const i=existing||C.makeItem('',1,bag||'Carry-on');
  const g=existing?parentOf(id).id:section||category||trip().groups[0]?.id||'new';
  show(existing?'Edit item':'Add item',`
    <label>Item name<input type="text" name="name" value="${esc(i.name)}" placeholder="e.g. Camera charger" maxlength="100" required autofocus></label>
    <label>Category<select id="which-group" name="category">${options([...groupChoices(),['new','+ New category']],g)}</select></label>
    <label id="custom-group" ${g==='new'?'':'hidden'}>Category name<input name="custom" maxlength="40" placeholder="e.g. Camera gear"></label>
    <div class="two"><label>Bag<select name="bag">${options(bagChoices(),i.bag)}</select></label>
      <div><label for="qty">Quantity</label><div class="stepper">${ib('dec','Decrease quantity','minus')}<input id="qty" type="number" inputmode="numeric" min="1" max="999" step="1" required name="qty" value="${i.qty}">${ib('inc','Increase quantity','plus')}</div></div></div>
    <label class="checkline"><input type="checkbox" name="packed" ${i.packed?'checked':''}>Already packed</label>`,fd=>{
      const name=fd.get('name').trim(), qty=Number(fd.get('qty')),dest=fd.get('category'), custom=fd.get('custom').trim();
      if(!name)return error('Enter an item name.');
      if(dest==='new'&&!checkGroupName(custom))return;
      const target=dest==='new'?C.makeGroup(custom):group(dest);
      change(()=>{
        if(dest==='new') trip().groups.push(target);
        if(existing && target.id!==g)group(g).items=group(g).items.filter(x=>x.id!==id);
        Object.assign(i,{name,qty,bag:fd.get('bag'),packed:fd.has('packed')});
        if(!existing||target.id!==g)target.items.push(i);
        folded.delete(target.id);
        if(!existing)clearView();
      },existing?'Item updated':'Item added');
      if(!existing)$(`[data-key="${i.id}"]`)?.scrollIntoView({block:'nearest'});
    },existing?'Save changes':'Add item');
  let picked=!!(existing||section||category);
  $('#which-group').onchange=e=>{picked=true;$('#custom-group').hidden=e.target.value!=='new';};
  if(suggest && trip().groups.length && !picked) {
    $('#editor').elements.namedItem('name').oninput=e=>{
      if(!picked)$('#which-group').value=suggest(e.target.value,trip().groups)||g;
    };
  }
}
function checkGroupName(name,id) {
  if(!name) {error('Enter a category name.'); return false;}
  if(trip().groups.some(g=>g.id!==id&&C.canonical(g.name)===C.canonical(name))) {
    error('This category already exists.');return false;
  }
  return true;
}
function groupDialog(id) {
  const g=group(id);
  show(g?'Rename category':'Add category',`<label>Category name<input name="name" maxlength="40" autofocus required value="${esc(g?.name||'')}" placeholder="e.g. Camera gear"></label>`,fd=>{
    const name=fd.get('name').trim();
    if(!checkGroupName(name,id))return;
    change(()=>{
      if(g)g.name=name;
      else {trip().groups.push(C.makeGroup(name));clearView();}
    },g?'Category renamed':'Category added');
    if(!g)$('#groups').lastElementChild.scrollIntoView({block:'nearest'});
  },g?'Save changes':'Add category');
}
function filterDialog() {
  show('Filter list',`
    <label>Bag<select name="bag">${options([['','All bags'],...bagChoices()],bag)}</select></label>
    <label>Category<select name="category">${options([['','All categories'],...groupChoices()],category)}</select></label>
    <label class="checkline"><input type="checkbox" name="remaining" ${remaining?'checked':''}>Show unpacked only</label>
    ${btn('clear','Clear all filters','reset','textbtn')}`,fd=>{
      bag=fd.get('bag');category=fd.get('category');remaining=fd.has('remaining');
      folded.clear();closeAll();drawList();$('.toggle').setAttribute('aria-checked',String(remaining));
    },'Apply filters');
}
function templates() {
  show('Packing templates',`<p class="hint">Preview a checklist, add missing items to your trip or use it to start a new one.</p>
    <div class="choices">${Object.entries(C.kits).filter(([k])=>k!=='blank').map(([key,[name,description,art]])=>`
      <button class="choice" type="button" data-act="kit" data-val="${key}"><img alt="" src="./assets/${art}.webp"><span><b>${name}</b><em>${description}</em></span></button>`).join('')}</div>`);
}
function kitDetail(key) {
  const t=trip(),groups=C.makeKit(key,t?C.days(t):7),added=t?C.mergeKit(C.clone(t),groups):0;
  show(C.kits[key][0],`
    <p class="hint">${C.progress(groups).total} items for ${t?C.duration(t):'7 days'}. Quantities adjust to new trip dates.</p>
    <div class="preview">${groups.map(g=>`<h3>${g.name}</h3><p>${g.items.map(i=>i.name+(i.qty>1?' ×'+i.qty:'')).join(', ')}</p>`).join('')}</div>
    ${t?added?btn('merge',`Add ${added} missing ${added===1?'item':'items'} to current trip`,'plus','primary wide',key):'<p>All these items are already on your list.</p>':''}
    ${btn('newKit','Use for a new trip','bag','outlined wide',key)}${btn('templates','All templates','layers','textbtn wide')}`);
}
function tips() {
  show('Packing tips',`<div class="tips">${[
    ['Essentials','Start with what you can’t replace','Gather travel documents, cards and keys in one pouch. Mark each item packed only when it goes into the bag.'],
    ['Clothing','Plan outfits by day','Lay out outfits, then look for layers you can wear twice. Packly suggests up to seven days of clothing. Adjust quantities if you won’t have laundry access.'],
    ['Toiletries','Walk through your morning','Picture the first ten minutes after you wake up. Add anything you use that’s missing from the list.'],
    ['Electronics','Match every device to a charger','Connect each cable to its device before packing. Keep cables you need during the journey in an easy-to-reach pocket.'],
    ['Extras','Do a last-room sweep','Check outlets, the bathroom, drawers and the back of the door. Repeat before leaving your accommodation.']
  ].map(([art,title,text])=>`<article>${sticker(art)}<div><h3>${title}</h3><p>${text}</p></div></article>`).join('')}</div>`);
}


function download(name,text,type) {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a'); a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function shareList(){
  show('Share list',`<p class="hint">Send a snapshot of this list. Your saved trip stays private.</p>
    <label class="checkline"><input id="shareRemaining" type="checkbox" ${remaining?'checked':''}>Unpacked items only</label>
    <label class="checkline"><input id="shareNotes" type="checkbox">Include trip notes</label>
    <textarea aria-label="List preview" class="output" readonly rows="7"></textarea>
    <div class="share-actions">${btn('copy','Copy list','copy','primary')}${btn('text','Save .txt','note','outlined')}${btn('print','Print','print','outlined')}</div>`);
  const update=()=>$('.output').value=C.toText(trip(),$('#shareRemaining').checked,$('#shareNotes').checked);
  $('#editor').addEventListener('change',update);update();
}
function printList() {
  $('#printout').textContent=modal.open && $('.output') ? $('.output').value : C.toText(trip(),remaining,false);
  window.print();
}
function settings(){
  show('Settings',`
    <label class="checkline"><input type="checkbox" id="dark" ${data.theme==='dark'?'checked':''}>Dark theme</label>
    <label class="checkline"><input type="checkbox" id="motion" ${data.motion?'checked':''}>Animations</label>
    <p class="hint">Your device’s reduced motion setting takes priority.</p>
    <hr><h3>Trips on this device</h3>
    <p class="hint">Trips are saved in this browser only. Export a backup before switching devices or clearing site data. Backups include notes.</p>
    ${btn('backup','Export backup','copy','outlined wide')}
    ${btn('import','Restore from backup','reset','outlined wide')}
    <input id="file" type="file" accept="application/json,.json" hidden>
    <p class="hint" id="offline">${offlineStatus()}</p><p class="hint">${PackAssist.enabled?"On-device item suggestions enabled.":"AI features are off. Lists are built from editable templates."}</p>`);
  $('#dark').onchange=e=>{data.theme=e.target.checked?'dark':'light';appearance();persist();undoState=null;toast.hidden=true;};
  $('#motion').onchange=e=>setMotion(e.target.checked);
  $('#file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';
    if(file.size>10*1024*1024)return error('This file is too large. Select a Packly backup under 10 MB.');
    try {
      const backup=C.validate(JSON.parse(await file.text()));
      if(!modal.open||$('#file')!==e.target)return;
      confirmAction('Restore backup?',`This replaces all ${data.trips.length} current trips and settings with ${backup.trips.length} trips and settings from the file. Export your current trips first if you want to keep them.`,'Restore',()=>{
        noStorage=false;change(()=>{data=backup;},'Backup restored',true,false);
      });
    } catch {if(modal.open&&$('#file'))error('Unable to restore. Use a valid Packly JSON backup. Current trips are unchanged.');}
  };
}
// All list markup is replaceable. Keep one delegated event handler.
function action(a,v,el) {
  const t=trip();
  const link=(key,text,ico,val='',danger=false)=>btn(key,text,ico,'menu-line'+(danger?' remove':''),val);
  switch(a) {
    case 'mobile':menu(el,link('trips','My trips','bag')+link('templates','Templates','layers')+link('tips','Packing tips','help')+link('settings','Settings','gear'));break;
    case 'trips':tripsDialog();break;
    case 'scenes':scenePicker(el);break;
    case 'scene':chooseScene(v);break;
    case 'toggleMotion':setMotion(!data.motion);hideMenu(true);break;
    case 'switch':change(()=>data.active=v,'',true,false);break;
    case 'templates':templates();break;
    case 'kit':kitDetail(v);break;
    case 'newKit':tripDialog(false,v);break;
    case 'merge':change(()=>C.mergeKit(t,C.makeKit(v,C.days(t))),'Missing items added',true);break;
    case 'tips':tips();break;
    case 'new':tripDialog();break;
    case 'editTrip':tripDialog(true);break;
    case 'share':shareList();break;
    case 'print':hideMenu();printList();break;
    case 'copy': {
      const fallback=()=>{if($('.output')){$('.output').select();error('Select and copy the text above using your device.');}};
      try {navigator.clipboard.writeText($('.output').value).then(()=>{closeAll();notify('List copied');},fallback);}
      catch {fallback();}
      break;
    }
    case 'text':download(`packly-${t.start}.txt`,$('.output').value,'text/plain;charset=utf-8');break;
    case 'settings':settings();break;
    case 'backup':download('packly-backup-'+C.localDate()+'.json',JSON.stringify(data),'application/json');break;
    case 'import':$('#file').click();break;
    case 'notes':show('Trip notes',`<label>Reminders<textarea name="notes" rows="6" maxlength="2000" placeholder="What do you need to remember?" autofocus>${esc(t.notes)}</textarea></label>`,fd=>change(()=>t.notes=fd.get('notes').trim(),'Notes saved'),'Save notes');break;
    case 'options':menu(el,link('duplicate','Duplicate trip','copy')+link('print','Print list','print')+link('reset','Unpack all','reset')+link('deleteTrip','Delete trip','trash','',true));break;
    case 'duplicate':change(()=>{const copy=C.duplicate(t);data.trips.unshift(copy);data.active=copy.id;},'Copy created with items unpacked',true);break;
    case 'reset':confirmAction('Unpack everything?','This clears every checkmark in this trip and keeps the items and their quantities.','Unpack all',()=>change(()=>t.groups.forEach(g=>g.items.forEach(i=>i.packed=false)),'All items unpacked',true));break;
    case 'deleteTrip':confirmAction('Delete trip?',`Remove “${t.name}” and all its items and notes?`,'Delete trip',()=>change(()=>{data.trips=data.trips.filter(x=>x!==t);data.active=data.trips[0]?.id??null;},'Trip deleted',true));break;
    case 'filter':filterDialog();break;
    case 'clear':clearView();closeAll();render();break;
    case 'clearBag':bag='';drawList();break;
    case 'clearCategory':category='';drawList();break;
    case 'unpacked':remaining=!remaining;folded.clear();drawList();$('.toggle').setAttribute('aria-checked',String(remaining));break;
    case 'search':case 'closeSearch':
      searchOpen=a==='search'&&!searchOpen;
      $('#finder').hidden=!searchOpen;
      if(searchOpen)$('#query').focus();
      else {$('#query').value=query='';drawList();$('[data-act="search"]').focus();}
      break;
    case 'add':itemDialog('',v);break;
    case 'editItem':itemDialog(v);break;
    case 'inc':case 'dec':$('#qty').value=Math.max(1,Math.min(999,Number($('#qty').value)+(a==='inc'?1:-1)));break;
    case 'itemMenu':menu(el,link('editItem','Edit item','pen',v)+link('deleteItem','Remove item','trash',v,true));break;
    case 'deleteItem':change(()=>{const g=parentOf(v);g.items=g.items.filter(i=>i.id!==v);},'Item removed');break;
    case 'fold':{
      const opened=folded.has(v);
      if(opened)folded.delete(v);else folded.add(v);
      $(`#items-${v}`).hidden=!opened;
      $(`[data-group="${v}"] .group-title`).setAttribute('aria-expanded',String(opened));
      $(`[data-group="${v}"] .fold`).classList.toggle('open',opened);break;
    }
    case 'groupMenu':menu(el,link('add','Add item','plus',v)+link('rename','Rename category','pen',v)+link('packGroup','Pack category','check',v)+link('deleteGroup','Delete category','trash',v,true));break;
    case 'addGroup':groupDialog('');break;
    case 'rename':groupDialog(v);break;
    case 'packGroup':change(()=>group(v).items.forEach(i=>i.packed=true),'Category packed');break;
    case 'deleteGroup':confirmAction('Delete category?',`Remove “${group(v).name}” and all ${group(v).items.length} items inside it?`,'Delete category',()=>change(()=>{t.groups=t.groups.filter(g=>g.id!==v);if(category===v)category='';},'Category deleted'));break;
    case 'close':closeAll();break;
    case 'undo':
      if(undoState?.unpack && !undoState.version){const item=itemOf(undoState.unpack);if(item)item.packed=false;}
      else if(undoState){data=undoState;clearView();}
      persist();render();notify('Change undone');break;
  }
}
document.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-act]');
  if(!pop.hidden&&!pop.contains(event.target)&&!popAnchor?.contains(event.target))hideMenu();
  if(trigger) action(trigger.dataset.act,trigger.dataset.val||'',trigger);
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  if(event.target.id==='editor')formAction?.(new FormData(event.target));
});
document.addEventListener('change',e=>{if(e.target.matches('[data-pack]'))mark(e.target);});
document.addEventListener('input',e=>{if(e.target.id==='query'){query=e.target.value;folded.clear();drawList();}});
document.addEventListener('keydown',e=>{
  if(modal.open)return;
  if(e.key==='Escape'){
    if(!pop.hidden)hideMenu(true);
    else if(searchOpen)action('closeSearch');
  }
  if(e.key==='/'&&trip()&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target.id!=='query') {
    e.preventDefault();hideMenu();if(!searchOpen)action('search');else $('#query').focus();
  }
});
document.addEventListener('focusin',e=>{
  if(!pop.hidden&&!pop.contains(e.target)&&!popAnchor?.contains(e.target))hideMenu();
});
window.addEventListener('resize',()=>hideMenu());
window.addEventListener('storage',e=>{
  if(e.key!==storageKey&&e.key!==null)return;
  if(modal.open||conflict||noStorage||dirty){
    conflict=true;warn('Changes detected in another tab. Export any edits here and reload before continuing.');return;
  }
  data=readState();clearView();closeAll();render();notify('Updated from another tab');
});
window.addEventListener('afterprint',()=>$('#printout').textContent='');
function refreshDate() {
  if($('#countdown'))$('#countdown').textContent=C.status(trip());
}
document.addEventListener('visibilitychange',refreshDate);
setInterval(refreshDate,60000);
render();



function offlineStatus() {
  if(!('serviceWorker' in navigator) || location.protocol==='file:')return 'Offline installation requires a supported browser and HTTPS or localhost.';
  if(navigator.serviceWorker.controller?.scriptURL===new URL('./sw.js',document.baseURI).href)return 'Ready offline on this device.';
  return 'Offline cache is not ready. Keep this page open while online.';
}
if ('serviceWorker' in navigator && location.protocol!=='file:') {
  function updateOffline() {
    if($('#offline'))$('#offline').textContent=offlineStatus();
  }
  navigator.serviceWorker.addEventListener('controllerchange',updateOffline);
  navigator.serviceWorker.register('./sw.js').catch(updateOffline);
}

