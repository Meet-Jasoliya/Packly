/* Pure packing and calendar logic. Runs without a DOM, network, or build step. */
const PackCore = (() => {
  'use strict';
  const covers = {japan: 'Kyoto', coast: 'Coast', alpine: 'Alps', city: 'Skyline'};
  const bags = ['Carry-on', 'Checked', 'Personal', 'Unassigned'];
  const kits = {
    city: ['City break', 'Everyday essentials for exploring a city.', 'city'],
    beach: ['Beach holiday', 'For the shore, the pool and sunny afternoons.', 'coast'],
    trail: ['Mountain trip', 'Layers, day hikes and outdoor gear.', 'alpine'],
    work: ['Business trip', 'Work essentials and meeting-ready outfits.', 'japan'],
    blank: ['Blank list', 'Start from scratch.', 'city']
  };
  const extras = {
    swim: ['Swimming', 'Clothing', ['Swimwear', 'Flip-flops', 'Quick-dry towel']],
    hiking: ['Hiking', 'Outdoors', ['Walking shoes', 'Daypack', 'Rain shell', 'Trail snacks', 'Offline map']],
    photo: ['Photography', 'Electronics', ['Camera', 'Memory card', 'Camera charger']],
    meetings: ['Meetings', 'Work', ['Laptop', 'Laptop charger', 'Notebook & pen', 'Business cards']]
  };
  const key = () => globalThis.crypto?.randomUUID?.() ||
    'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const canonical = name => name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
  const DAY = 86400000;
  const dayNumber = iso => Date.parse(iso + 'T00:00:00Z') / DAY;
  function localDate(d = new Date()) {
    return [d.getFullYear(), ('0'+(d.getMonth()+1)).slice(-2), ('0'+d.getDate()).slice(-2)].join('-');
  }
  const shift = (iso, offset) => new Date((dayNumber(iso)+offset)*DAY).toISOString().slice(0,10);
  const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
    s >= '1900-01-01' && s <= '9999-12-31' && Number.isFinite(dayNumber(s)) && shift(s,0) === s;
  const days = t => dayNumber(t.end) - dayNumber(t.start) + 1;
  const duration = t => days(t) + (days(t)===1 ? ' day' : ' days');
  function dateRange(t) {
    const label = iso => new Date(iso+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
    const a = t.start, b = t.end;
    if(a===b) return label(a)+', '+a.slice(0,4);
    const year = a.slice(0,4) !== b.slice(0,4) ? ', '+a.slice(0,4) : '';
    return label(a)+year+' – '+(a.slice(0,7)===b.slice(0,7) ? Number(b.slice(-2)) : label(b))+', '+b.slice(0,4);
  }
  function status(t, today = localDate()) {
    const n = dayNumber(t.start)-dayNumber(today);
    if(n>1) return 'In '+n+' days';
    if(n===1) return 'Tomorrow';
    if(n===0) return 'Today';
    return t.end < today ? 'Trip complete' : 'On your trip';
  }

  const makeItem = (name, qty=1, bag='Carry-on') => ({id:key(), name, qty, bag, packed:false});
  const makeGroup = name => ({id:key(), name, items:[]});
  function makeKit(kit, length, activities = []) {
    const groups = [];
    // Pack for up to one week between laundry days.
    const n = Math.min(7,Math.max(1,length));
    const add = (category, items, bag='Carry-on') => {
      let group = groups.find(g => g.name===category);
      if (!group) { group=makeGroup(category); groups.push(group); }
      for (const entry of items) {
        const [name, qty, where] = typeof entry==='string' ? [entry] : entry;
        if(!groups.some(g => g.items.some(i => i.name===name))) {
          group.items.push(makeItem(name,qty,where || bag));
        }
      }
    };
    if (kit !== 'blank') {
      add('Essentials',['Passport', 'Wallet & cards','Boarding pass','Travel insurance','House keys'],'Personal');
      add('Clothing', [['T-shirts',n], ['Trousers',Math.ceil(n/3)], ['Underwear',n], ['Socks',n], 'Sleepwear', 'Light jacket', 'Walking shoes']);
      add('Toiletries',['Toothbrush','Toothpaste','Deodorant','Face wash','Sunscreen']);
      add('Electronics',['Phone charger','Power bank','Headphones','Travel adapter'],'Personal');
      add('Extras',['Water bottle','Laundry bag','Sunglasses']);
    }
    if(kit==='city') add('Extras',['Compact umbrella','Daypack']);
    if(kit==='beach') { add('Extras',['Sun hat','Beach bag']); activities=[...activities,'swim']; }
    if(kit==='trail') { add('Clothing',['Fleece jacket','Warm hat']); activities=[...activities,'hiking']; }
    if(kit==='work') { add('Clothing',[['Dress shirts',Math.min(n,4)],'Formal shoes']); activities=[...activities,'meetings']; }
    for (const id of new Set(activities)) {
      const [,group,names] = extras[id];
      add(group,names,['Work','Electronics'].includes(group)?'Personal':'Carry-on');
    }
    return groups;
  }

  function mergeKit(trip, groups) {
    const used = new Set(trip.groups.flatMap(g=>g.items.map(i=>canonical(i.name))));
    let added = 0;
    for(const source of groups) {
      const fresh = source.items.filter(i=>!used.has(canonical(i.name)));
      if(!fresh.length) continue;
      let group = trip.groups.find(g=>canonical(g.name)===canonical(source.name));
      if(!group) { group=makeGroup(source.name); trip.groups.push(group); }
      for(const item of fresh) {
        used.add(canonical(item.name));
        group.items.push({...item,id:key(),packed:false});
        added++;
      }
    }
    return added;
  }
  function progress(groups) {
    const all = groups.flatMap(g=>g.items);
    const total=all.length, done=all.filter(i=>i.packed).length;
    const percent = total===0 ? 0 : done===total ? 100 : Math.min(99,Math.round(done/total*100));
    return {total,done,percent,left:total-done};
  }
  function example(today=localDate()) {
    const groups=makeKit('city',7);
    const packed = ['Passport','Boarding pass','Wallet & cards','T-shirts','Socks','Underwear','Toothbrush','Toothpaste','Phone charger','Headphones'];
    for (const g of groups) for (const i of g.items) i.packed=packed.includes(i.name);
    [groups[0].items[1],groups[0].items[3]]=[groups[0].items[3],groups[0].items[1]];
    const trip = {id:key(), name:'Kyoto, Japan', start:shift(today,12),end:shift(today,18),cover:'japan',groups,
      notes:'Pick up pocket Wi-Fi at the airport.\nLeave room for souvenirs!',sample:true};
    return {version:1,active:trip.id,trips:[trip],theme:'light',motion:true};
  }
  // Treat both local storage and imported backups as untrusted data.
  function validate(data) {
    function requireValue(ok) { if(!ok) throw new Error('Invalid Packly backup. Choose a complete, unmodified JSON export.'); }
    const unique = new Set();
    const checkId = id => {
      requireValue(typeof id==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id) && !unique.has(id));
      unique.add(id);
    };
    const title = (value,max) => requireValue(typeof value==='string' && value.trim().length && value.length<=max);
    requireValue(data?.version===1 && Array.isArray(data.trips) && ['light','dark'].includes(data.theme) && typeof data.motion==='boolean');
    for(const t of data.trips) {
      checkId(t.id); title(t.name,60);
      requireValue(Object.hasOwn(covers,t.cover) && typeof t.cover==='string' && isDate(t.start) && isDate(t.end) && days(t)>0);
      requireValue(typeof t.notes==='string' && t.notes.length<=2000 && Array.isArray(t.groups));
      for(const g of t.groups) {
        checkId(g.id); title(g.name,40);
        requireValue(Array.isArray(g.items));
        for(const i of g.items) {
          checkId(i.id); title(i.name,100);
          requireValue(Number.isInteger(i.qty) && i.qty>=1 && i.qty<=999 && bags.includes(i.bag) && typeof i.packed==='boolean');
        }
      }
    }
    requireValue(data.trips.length ? data.trips.some(t=>t.id===data.active) : data.active===null);
    return data;
  }
  function duplicate(t) {
    const copy=clone(t);
    copy.id=key(); copy.sample=false;
    copy.name=t.name.slice(0,53).trim()+' (copy)';
    for(const g of copy.groups) {
      g.id=key();
      for(const item of g.items) { item.id=key(); item.packed=false; }
    }
    return copy;
  }
  function toText(t,remaining=false,notes=false) {
    const lines = [t.name, dateRange(t)+' · '+duration(t)];
    for(const group of t.groups) {
      const items = group.items.filter(i=>!remaining || !i.packed);
      if(!items.length) continue;
      lines.push('', group.name);
      for(const i of items) lines.push((i.packed?'[x] ':'[ ] ')+i.name+(i.qty>1?' × '+i.qty:'')+' · '+i.bag);
    }
    if(lines.length===2) lines.push('',remaining?'Nothing left to pack.':'No items yet.');
    if(notes && t.notes) lines.push('', 'Trip notes', t.notes);
    return lines.join('\n');
  }
  return {key,clone,canonical,covers,kits,bags,extras,localDate,shift,isDate,days,dateRange,status,duration,
    makeItem,makeGroup,makeKit,mergeKit,progress,example,duplicate,validate,toText};
})();
if (typeof module !== 'undefined') module.exports=PackCore;
