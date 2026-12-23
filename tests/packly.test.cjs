
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const web=fs.existsSync(path.join(root,'dist/index.html'))?path.join(root,'dist'):root;
const C=require(path.join(web,'core.js'));
const assist=require(path.join(web,'assist.js'));
const state=()=>C.example('2026-12-22');
const trip=()=>state().trips[0];

test('The sample trip is valid and self-consistent',()=>{
  const t=C.validate(state()).trips[0];
  assert.deepEqual(C.progress(t.groups),{done:10,total:26,percent:38,left:16});
  assert.equal(t.start,'2027-01-03');
  assert.equal(C.duration(t),'7 days');
  assert.equal(C.dateRange(t),'Jan 3 – 9, 2027');
});
test('Single days, leap days and invalid dates',()=>{
  assert.equal(C.duration({start:'2028-02-29',end:'2028-02-29'}),'1 day');
  assert.equal(C.days({start:'2028-02-28',end:'2028-03-01'}),3);
  for(const v of ['2027-02-29','2026-04-31','0001-04-21','2099-1-1',null,'','2026-02-25T00:00']) assert.equal(C.isDate(v),false);
});
test('Cross-year date range and inclusive daylight-saving boundaries',()=>{
  assert.equal(C.dateRange({start:'2026-12-31',end:'2027-01-01'}),'Dec 31, 2026 – Jan 1, 2027');
  assert.equal(C.days({start:'2026-03-07',end:'2026-03-09'}),3);
  assert.equal(C.days({start:'2026-10-31',end:'2026-11-02'}),3);
});
test('Departure countdown covers every boundary',()=>{
  const t=trip();
  for (const [day,label] of [[-2,'In 2 days'],[-1,'Tomorrow'],[0,'Today'],[1,'On your trip'],[6,'On your trip'],[7,'Trip complete']]) {
    assert.equal(C.status(t,C.shift(t.start,day)),label);
  }
});
test('Empty categories never count as completed items',()=>{
  assert.deepEqual(C.progress([C.makeGroup('Empty')]),{done:0,total:0,percent:0,left:0});
});
test('Only a complete list reaches 100 percent',()=>{
  const items=Array.from({length:500},()=>({...C.makeItem('test'),packed:true}));
  assert.equal(C.progress([{items}]).percent,100);
  items[0].packed=false;
  assert.equal(C.progress([{items}]).percent,99);
});
test('Quantities and laundry cap apply to every nonempty kit',()=>{
  for(const id of Object.keys(C.kits)) {
    if(id==='blank')continue;
    for(const days of [1,2,6,7,8,30]) {
      const groups=C.makeKit(id,days);
      assert.equal(groups.flatMap(g=>g.items).find(i=>i.name==='Socks').qty,Math.min(days,7));
      assert.equal(C.progress(groups).done,0);
    }
  }
});
test('All template and activity combinations are unique and serializable',()=>{
  for(const id of Object.keys(C.kits)) for(let mask=0;mask<16;mask++) {
    const s=state(),groups=C.makeKit(id,4,Object.keys(C.extras).filter((k,i)=>mask & (1<<i)));
    const names=groups.flatMap(g=>g.items.map(i=>C.canonical(i.name)));
    assert.equal(new Set(names).size,names.length);
    s.trips[0].groups=groups;
    C.validate(JSON.parse(JSON.stringify(s)));
  }
});
test('Blank lists and deleting the last trip both round-trip',()=>{
  const s=state();
  assert.deepEqual(C.makeKit('blank',4),[]);
  s.trips=[];s.active=null;
  C.validate(s);
});
test('Merging a template preserves user quantities, bags and packed state',()=>{
  const t=trip(),item=t.groups[0].items[0];
  item.name='  PAssPort ';item.qty=3;item.bag='Checked';
  const before=C.clone(item),kit=C.makeKit('beach',2);
  assert.equal(C.mergeKit(t,kit),5);
  assert.equal(C.mergeKit(t,kit),0);
  assert.deepEqual(item,before);
});
test('Duplicating a trip resets checkboxes and produces independent IDs',()=>{
  const s=state(),copy=C.duplicate(s.trips[0]);
  s.trips.push(copy);C.validate(s);
  assert.equal(C.progress(copy.groups).done,0);
  copy.groups[0].items[0].name='Edited';
  assert.equal(s.trips[0].groups[0].items[0].name,'Passport');
});
test('Sharing omits notes by default and respects the remaining-only filter',()=>{
  const t=trip();
  assert.ok(!C.toText(t).includes(t.notes));
  assert.ok(C.toText(t,false,true).includes(t.notes));
  assert.ok(!C.toText(t,true).includes('Passport'));
  assert.ok(C.toText(t,true).includes('Travel insurance'));
  assert.match(C.toText(t),/T-shirts × 7/);
});
test('Unicode and punctuation survive backup and restore',()=>{
  const s=state();s.trips[0].notes='旅行 🗺️\nજૂનાગઢ <&> “नमस्ते”';
  assert.deepEqual(C.validate(JSON.parse(JSON.stringify(s))),s);
});
test('Restoration rejects malformed or incompatible backups',()=>{
  for(const invalid of [null,[],{},'text',{...state(),version:2},{...state(),active:'missing'}])assert.throws(()=>C.validate(invalid));
  for(const tweak of [
    t=>t.cover='../bad',t=>t.start='2027-02-29',t=>t.start='2028-06-05',t=>t.groups=null,t=>t.id='bad!id',
    t=>t.groups[0].id=t.id,t=>t.groups[0].items[0].qty=0,t=>t.groups[1].items[0].qty=1.2,
    t=>t.groups[0].items[0].packed='false',t=>t.groups[0].items[0].bag='XYZ',t=>t.notes='x'.repeat(2001)
  ]) {
    const s=state();tweak(s.trips[0]);assert.throws(()=>C.validate(s));
  }
});
test('The release ships with item predictions disabled',()=>assert.equal(assist.enabled,false));
test('The optional classifier skips unknown items and missing categories',()=>{
  const guess=assist.train(),groups=trip().groups;
  assert.equal(guess('USB charger',groups),groups.find(g=>g.name==='Electronics').id);
  assert.equal(guess('unrecognized',groups),null);
  assert.equal(guess('passport',[]),null);
});
test('Production entry point and manifest use local, existing files',()=>{
  const html=fs.readFileSync(path.join(web,'index.html'),'utf8');
  const manifest=JSON.parse(fs.readFileSync(path.join(web,'app.webmanifest'),'utf8'));
  const files=[...html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map(m=>m[1]);
  for(const asset of [...files,...manifest.icons.map(i=>i.src),'./sw.js'])assert.ok(fs.statSync(path.join(web,asset)).isFile(),asset);
  assert.equal(manifest.start_url,'./');
  assert.doesNotMatch(html,/<script[^>]*src="https?:|id="qa"/);
});
test('Offline worker installs under a repository subpath and serves the app from cache',async()=>{
  const scope='https://example.github.io/packly/',listeners={},cached=new Map(),removed=[];
  const self={skipWaiting:async()=>{},registration:{scope},location:new URL(scope),clients:{claim(){}},addEventListener:(event,handler)=>listeners[event]=handler};
  const cache={
    async addAll(requests) {
      for(const req of requests) {
        assert.ok(req.url.startsWith(scope));
        cached.set(req.url,fs.readFileSync(path.join(web,req.url.slice(scope.length))));
      }
    },
    match:key=>cached.get(key)
  };
  const caches={open:async()=>cache,keys:async()=>['packly:'+scope+':old','unrelated'],delete:k=>removed.push(k)};
  vm.runInNewContext(fs.readFileSync(path.join(web,'sw.js'),'utf8'),{self,caches,Request,URL,fetch(){throw Error('offline');}});
  const run=async (name,request)=>{
    let promise;
    listeners[name]({waitUntil:p=>promise=p,respondWith:p=>promise=p,request});
    return await promise;
  };
  await run('install');await run('activate');
  assert.deepEqual(removed,['packly:'+scope+':old']);
  const page=await run('fetch',{url:scope+'?a=b',mode:'navigate',method:'GET'});
  assert.match(page.toString(),/<title>Packly/);
  for(const filename of fs.readdirSync(web))if(/\.(js|html|css|webmanifest)$/.test(filename)&&filename!=='sw.js')assert.ok(cached.has(scope+filename),filename);
  for(const file of fs.readdirSync(path.join(web,'assets')))if(!file.endsWith('.txt'))assert.ok(cached.has(scope+'assets/'+file),file);
  assert.equal(await run('fetch',{url:scope+'app.js',method:'POST'}),undefined);
  assert.equal(await run('fetch',{url:'https://example.com/other',method:'GET'}),undefined);
});


const scenes=require(path.join(web,'scenes.js'));
function letters(){
  const pixels=new Uint8ClampedArray(8*12*4);
  for(const x of [0,1,4,5,7])for(let y=(x===7?8:2);y<=9;y++)pixels[(y*8+x)*4+3]=255;
  // Antialiasing beyond the visible edge is not a supporting stroke.
  pixels[3]=32;
  return {el:{},left:100,top:200,right:108,bottom:212,ink:scenes.contours(pixels,8,12)};
}
test('A falling petal finds a stroke even if one frame spans the entire label',()=>{
  const t=letters();
  assert.equal(scenes.hit([t],100.5,190,217,false),t);
  assert.equal(scenes.surfaceAt(t,100.5,false),202);
  assert.equal(scenes.hit([t],102,190,217,false),null);
  assert.equal(scenes.hit([t],107,190,217,false),null);
  assert.equal(scenes.hit([t],99.9,190,217,false),null);
  assert.equal(scenes.hit([t],101,217,190,false),null);
});
test('Bubbles catch on the underside and skip spaces',()=>{
  const t=letters();
  assert.equal(scenes.hit([t],101,218,201,true),t);
  assert.equal(scenes.hit([t],103,218,201,true),null);
  assert.equal(scenes.hit([t],105,218,212,true),null);
  assert.equal(scenes.surfaceAt(t,101,true),209);
  assert.equal(scenes.contact(t,scenes.landing(t,true,0),6,true).y,215);
});
test('A perched particle follows its letter through scrolling and releases if the row disappears',()=>{
  const t=letters(),anchor=scenes.landing(t,false,.25);
  assert.equal(anchor.offset,4);
  const p=scenes.contact(t,anchor,7,false);
  const scrolled={...t,top:127,bottom:139,left:112,right:120};
  const next=scenes.contact(scrolled,anchor,7,false);
  assert.equal(next.x-p.x,12);
  assert.ok(Math.abs(next.y-p.y+73)<1e-9);
  assert.equal(scenes.contact(null,anchor,7,false),null);
  assert.equal(scenes.landing({...t,ink:{top:[-1,-1]}},false),null);
});
test('Quiet areas protect controls and keep nearby transitions gradual',()=>{
  const zones=[{left:30,top:80,right:76,bottom:124}];
  const opacity=x=>scenes.opacityAt({x,y:100,r:8},zones);
  assert.equal(opacity(48),0);
  assert.ok(opacity(86)>0 && opacity(86)<1);
  assert.equal(opacity(100),1);
});
test('Every scene scales down on phones and caps the particle count on large displays',()=>{
  for(const id of Object.keys(C.covers)){
    const small=scenes.countFor(id,320,690);
    const large=scenes.countFor(id,1280,920);
    assert.ok(small>0&&small<large);
    assert.ok(scenes.countFor(id,7680,4320)<=35);
  }
  assert.equal(scenes.countFor(undefined,1280,920),0);
});
test('The skyline plane crosses the title midpoint and then climbs smoothly',()=>{
  for(const w of [290,360,580,1170]){
    const t={left:24,right:w*.54,top:48,bottom:102};
    const flight=x=>scenes.flightPath(w,t,x);
    assert.equal(flight((t.left+t.right)/2).y,75);
    assert.ok(flight(w).y<flight(t.right).y);
    assert.ok(flight(w).y>0);
    assert.ok(Math.abs(flight(t.right+.001).y-flight(t.right-.001).y)<.001);
  }
});
test('Reduced motion, pausing, dialogs and hidden tabs stop the animation loop',()=>{
  const listeners={},observers=new Map(),frames=new Map();
  let id=0;
  const media={matches:true,addEventListener:(name,fn)=>listeners.media=fn};
  const canvas={hidden:true,width:0,getContext:()=>({}),setAttribute(){},remove(){}};
  const dialog={open:false};
  const listen=(name,fn)=>listeners[name]=fn;
  const doc={createElement:()=>({...canvas}),getElementById:key=>key==='dialog'?dialog:{},
    hidden:false,createRange:()=>({}),addEventListener:listen};
  const env={module:{},matchMedia:()=>media,document:doc,window:{addEventListener:listen},
    MutationObserver:class{constructor(fn){this.fn=fn;}observe(el){observers.set(el,this.fn);}},
    Path2D:class{},requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},
    cancelAnimationFrame:key=>frames.delete(key)};
  vm.runInNewContext(fs.readFileSync(path.join(web,'scenes.js'),'utf8'),env);
  const api=env.module.exports.attach(canvas);
  api.configure('japan',true);
  assert.equal(frames.size,0);
  assert.equal(canvas.hidden,true);
  media.matches=false;listeners.media();
  api.configure('alpine',true);
  assert.equal(frames.size,1);
  assert.equal(canvas.hidden,false);
  doc.hidden=true;listeners.visibilitychange();assert.equal(frames.size,0);
  doc.hidden=false;listeners.visibilitychange();assert.equal(frames.size,1);
  dialog.open=true;observers.get(dialog)();assert.equal(frames.size,0);
  dialog.open=false;observers.get(dialog)();assert.equal(frames.size,1);
  api.configure('city',false);
  assert.equal(frames.size,0);assert.equal(canvas.hidden,true);
  api.configure('city',true);
  media.matches=true;listeners.media();assert.equal(frames.size,0);
  media.matches=false;listeners.media();
  api.configure(undefined,true);
  assert.equal(frames.size,0);assert.equal(canvas.hidden,true);
});
