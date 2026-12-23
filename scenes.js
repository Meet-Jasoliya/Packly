/* Original scene artwork and lightweight screen-space physics for Packly. */
const PackScenes = (()=>{

  'use strict';
  const {sin,cos,PI,abs,min,max,round,floor,random}=Math;
  const tau=PI*2;
  const between=(a,b)=>a+(b-a)*random();
  const limit=(n,a,b)=>max(a,min(n,b));
  const density={japan:26,coast:20,alpine:7,city:16};
  function countFor(scene,w,h) {
    if(!Object.hasOwn(density,scene))return 0;
    const scale=limit(Math.sqrt(w*h/1160000),.46,1.32);
    return round(density[scene]*scale);
  }

  // Rasterize just the visible labels once per type style, never the document.
  // For each x, store the first and last ink pixels. Gaps stay empty.
  function contours(pixels,w,h) {
    const top=new Int16Array(w).fill(-1);
    const bottom=new Int16Array(w).fill(-1);
    for(let x=0;x<w;x++){
      for(let y=0;y<h;y++){
        if(pixels[(y*w+x)*4+3]<96)continue;
        if(top[x]<0)top[x]=y;
        bottom[x]=y;
      }
    }
    return {top,bottom};
  }
  function profile(el,rect) {
    const css=getComputedStyle(el);
    const bitmap=document.createElement('canvas');
    bitmap.width=Math.ceil(rect.width);
    bitmap.height=Math.ceil(rect.height);
    const pen=bitmap.getContext('2d',{willReadFrequently:true});
    if(!pen)return null;
    const {width:w,height:h}=bitmap;
    pen.font=`${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    if('letterSpacing' in pen)pen.letterSpacing=css.letterSpacing==='normal'?'0px':css.letterSpacing;
    pen.direction=css.direction;
    pen.textAlign='left';
    const text=el.textContent.trim().replace(/\s+/g,' ');
    const m=pen.measureText(text);
    const base=(h+(m.fontBoundingBoxAscent??h*.78)-(m.fontBoundingBoxDescent??h*.22))/2;
    pen.scale(rect.width/max(1,m.width),1);
    pen.fillText(text,0,base);
    let map;
    try {map=contours(pen.getImageData(0,0,w,h).data,w,h);}
    catch {
      // Canvas readback can be disabled in private browsing.
      map={top:new Int16Array(w).fill(round(h*.16)),bottom:new Int16Array(w).fill(round(h*.83))};
    }
    return map;
  }
  // Ignore low punctuation for falling particles. A petal balanced on a
  // comma would cover the adjacent letters on a tightly spaced heading.
  function catches(t,y,up) {
    if(y<0)return false;
    const half=(t.bottom-t.top)*.5;
    return up?y>=half:y<=half;
  }
  function surfaceAt(target,x,up) {
    const pos=floor(x-target.left);
    const pixel=(up?target.ink.bottom:target.ink.top)[pos];
    return catches(target,pixel,up) ? target.top+pixel : null;
  }
  // A swept test prevents a fast-moving petal from skipping thin strokes.
  function hit(targets,x,from,to,up) {
    for(const t of targets) {
      if(x<t.left||x>=t.right||max(from,to)<t.top||min(from,to)>t.bottom)continue;
      const edge=surfaceAt(t,x,up);
      if(edge===null)continue;
      if(up?from>=edge&&to<=edge:from<=edge&&to>=edge)return t;
    }
    return null;
  }

  // Small vector drawings, kept local so all four scenes work offline.
  const paths=new Map();
  function shape(ctx,color,path,edge,width=1) {
    if(!paths.has(path))paths.set(path,new Path2D(path));
    const p=paths.get(path);
    ctx.fillStyle=color;
    ctx.fill(p);
    if(edge) {ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke(p);}
  }
  function circle(ctx,x,y,r,color) {
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function petal(c,p,t) {
    const sway=sin(p.phase+t*2.4);
    c.rotate(p.perch?-.2+sway*.12:p.tilt+.5*sin(p.phase+t*2.1));
    c.scale(p.r/8,p.r/8*(p.perch?.78:.26+.74*abs(cos(p.phase+t*1.65))));
    const paint=c.createLinearGradient(-8,0,6,4);
    paint.addColorStop(0,p.color>.5?'#e54970':'#ec6580');
    paint.addColorStop(.66,p.color>.5?'#ff99ad':'#ffabb9');
    paint.addColorStop(1,'#ffd0c9');
    shape(c,paint,'M-8 1Q-5-5 1-5Q7-5 8-1L5.1.2 7.9 1.6C5.5 6-.5 7-8 1Z','#ed688283',.5);
    shape(c,'#fff5e86b','M-6 1Q.2-.5 5-3Q0 .7-6 1');
  }
  function bubble(c,p,t) {
    const r=p.r*(1+.04*sin(t*3+p.phase));
    if(p.burst>0){
      const u=1-p.burst/.38;
      c.globalAlpha*=1-u;
      for(let i=0;i<7;i++){
        const a=i*tau/7+p.phase;
        circle(c,cos(a)*r*(1+u*1.6),sin(a)*r*(1+u*1.6)+u*u*5,(1-u)*1.6,'#28b5b2');
      }
      return;
    }
    c.scale(1+.04*cos(t*3+p.phase),1);
    const color=c.createLinearGradient(-r,-r*.7,r,r*.7);
    color.addColorStop(0,'#00b3bc');
    color.addColorStop(.27,'#78e6e8');
    color.addColorStop(.52,'#249cbc');
    color.addColorStop(.83,'#b388d5');
    color.addColorStop(1,'#41b8ba');
    const fill=c.createRadialGradient(0,0,r*.42,0,0,r);
    fill.addColorStop(0,'#77d8e500');fill.addColorStop(1,'#77d8e556');
    circle(c,0,0,r,fill);
    c.lineWidth=1.15;c.strokeStyle=color;c.stroke();
    c.beginPath();c.arc(0,0,r*.7,3.65,4.62);
    c.strokeStyle='#fff';c.lineCap='round';c.lineWidth=1.5;c.stroke();
    circle(c,r*.55,r*.35,r*.135,'#fff');
  }
  function butterfly(c,p,t) {
    const wing=p.perch ? .66+.25*cos(t*3+p.phase) : .24+.76*abs(sin(t*13+p.phase));
    const fill=p.color<.33?'#49b6cb':p.color<.66?'#ffb324':'#ff784c';
    c.rotate(p.perch?.12*sin(p.phase):p.angle);
    c.scale(p.r/10,p.r/10);
    c.lineCap='round';
    for(const side of [-1,1]){
      c.save();
      c.scale(side*wing,1);
      shape(c,fill,'M0 1C3-6 13-10 11-4Q10 0 6 1C11 3 6 10 2 6Q0 5 0 1Z','#253846',1.1);
      shape(c,'#253846','M2 1L6 0 8 1 6.2 2ZM8-6Q13-9 10-2L8-3Z');
      circle(c,9.4,-4.8,.68,'#fffce8');
      circle(c,5.6,4,.86,'#fff5c9');
      c.restore();
    }
    c.fillStyle='#263940';c.beginPath();c.ellipse(0,1,1,4.6,0,0,tau);c.fill();
    c.strokeStyle='#263940';c.lineWidth=.65;c.beginPath();c.moveTo(-2,-5);c.lineTo(0,-2);c.lineTo(2,-5);c.stroke();
  }
  function gleam(c,p,t) {
    const scale=p.r*(.6+.35*sin(1.8*t+p.phase));
    c.scale(scale,scale);
    shape(c,p.color<.4?'#fa8448':'#f4b440','M0-1.3Q.12-.15 1 0Q.1.1 0 1.3Q-.12.15-1 0Q-.1-.15 0-1.3');
  }
  const sprites={japan:petal,coast:bubble,alpine:butterfly,city:gleam};

  // The airliner passes below the type layer, then banks up over the skyline.
  function plane(c,x,y,slope,scale,t) {
    c.save();
    c.translate(x,y);c.rotate(Math.atan(slope));c.scale(scale,scale);
    const streak=c.createLinearGradient(-180,0,-23,0);
    streak.addColorStop(0,'#ef874000');streak.addColorStop(.7,'#ff8c5e66');streak.addColorStop(1,'#f7804ebf');
    shape(c,streak,'M-26 2L-187 3-26 4ZM-26 6L-172 9-26 7Z');
    c.lineJoin='round';
    shape(c,'#ee6845','M-18-1-30-15-23-15-6-1M-4-2-13-12-8-12 6-2','#364862',.85);
    shape(c,'#fffaf0','M-32-4-25-4-20-2 15-3Q20-3 24 0Q38 5 24 7L-8 7Q-22 6-32-4Z','#304764',1.15);
    shape(c,'#2d6281','M-26 0Q-9 5 30 4Q29 7 21 7H-8Q-17 6-26 0M15-2H19L23 1H16Z');
    for(let i=-10;i<=12;i+=4)circle(c,i,.5,.9,'#294055');
    shape(c,'#fc7342','M-3 4-19 17-11 17 10 4Z','#304764',1.1);
    if(sin(5*t)>.45)circle(c,-27,-15,1.6,'#ffdb7e');
    c.restore();
  }
  function flightPath(width,target,x) {
    const middle=(target.top+target.bottom)/2;
    const climb=min(42,width*.056);
    const span=max(width-target.right,width*.35);
    const u=limit((x-target.right)/span,0,1);
    const slope=-.03;
    return {y:middle+(x-(target.left+target.right)/2)*slope-climb*u*u*(3-2*u),
      slope:slope-climb*6*u*(1-u)/span};
  }

  // Pick real strokes, including the raised dots and curves of the title.
  function landing(t,up,fraction=random()) {
    const row=up?t.ink.bottom:t.ink.top;
    const start=floor(fraction*row.length);
    for(let i=0;i<row.length;i++){
      const offset=(start+i)%row.length;
      if(catches(t,row[offset],up))return {el:t.el,offset};
    }
    return null;
  }
  function contact(t,anchor,r,up) {
    if(!t || !anchor)return null;
    const x=t.left+anchor.offset+.5;
    const y=surfaceAt(t,x,up);
    if(y===null)return null;
    return {x,y:y+(up?r:-.52*r)};
  }
  function opacityAt(p,quiet) {
    let a=1;
    for(const q of quiet) {
      const gap=max(q.left-p.x,p.x-q.right,q.top-p.y,p.y-q.bottom);
      a=min(a,limit((gap-p.r*.4)/14,0,1));
      if(!a)break;
    }
    return a;
  }
  function sizeCanvas(canvas,c,w,h,dpr) {
    const W=round(w*dpr),H=round(h*dpr);
    if(canvas.width!==W||canvas.height!==H){
      canvas.width=W;canvas.height=H;
    }
    c.setTransform(dpr,0,0,dpr,0,0);
  }

  function attach(canvas) {
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const reduced=()=>media.matches;
    const ctx=canvas?.getContext('2d');
    if(!ctx || typeof Path2D==='undefined')return {reduced,configure(){}};
    const main=document.getElementById('main'),dialog=document.getElementById('dialog');
    const jet=document.createElement('canvas');
    jet.className='airliner';
    jet.setAttribute('aria-hidden','true');
    const sky=jet.getContext('2d');
    const range=document.createRange();
    let scene,enabled=false,pool=[],raf=0,prev=0,clock=0;
    let w=0,h=0,scale=1,dirty=true,profiles=new WeakMap();
    let targets=[],byNode=new Map(),quiet=[],flight=null,flyTime=0;
    const invalidate=()=>{dirty=true;};
    const visible=r=>r.width>0&&r.height>0&&r.top<h+48&&r.bottom>-48;

    // Read layout only when it changes. A Range measures the letters, unlike
    // a heading's box, which can occupy the entire width of its container.
    function measure() {
      dirty=false;
      const rect=canvas.getBoundingClientRect();
      const oldWidth=w,oldHeight=h;
      w=max(1,rect.width);h=max(1,rect.height);
      scale=min(devicePixelRatio||1,1.75,Math.sqrt(3700000/(w*h)));
      sizeCanvas(canvas,ctx,w,h,scale);
      if(oldWidth && (oldWidth!==w||oldHeight!==h)){
        for(const p of pool) {p.x*=w/oldWidth;p.y*=h/oldHeight;}
      }
      targets=[];byNode.clear();quiet=[];flight=null;
      const hero=main.querySelector('.hero');
      if(scene==='city' && hero && sky) {
        if(jet.parentElement!==hero)hero.prepend(jet);
        const b=hero.getBoundingClientRect();
        if(visible(b)){
          range.selectNodeContents(hero.querySelector('h1'));
          const r=range.getClientRects()[0];
          if(r) {
            sizeCanvas(jet,sky,b.width,b.height,scale);
            flight={w:b.width,h:b.height,left:r.left-b.left,right:r.right-b.left,
              top:r.top-b.top,bottom:r.bottom-b.top};
          }
        }
      } else if(jet.parentElement)jet.remove();

      const selector='.hero h1,.toolbar h2,.group-title span,.item-name,.summary h2,.notehead h2,.empty h3';
      for(const el of main.querySelectorAll(selector)){
        const box=el.getBoundingClientRect();
        if(!visible(box))continue;
        if(scene==='city'){quiet.push(box);continue;}
        range.selectNodeContents(el);
        const rects=range.getClientRects();
        if(rects.length!==1){quiet.push(box);continue;}
        const r=rects[0];
        if(!r.width || !r.height)continue;
        let item=profiles.get(el);
        if(!item||item.w!==r.width||item.h!==r.height||item.name!==el.textContent) {
          item={w:r.width,h:r.height,name:el.textContent,ink:profile(el,r)};
          profiles.set(el,item);
        }
        if(!item.ink)continue;
        const target={el,ink:item.ink,left:r.left,right:r.right,top:r.top,bottom:r.bottom,
          hero:el.tagName==='H1',small:el.classList.contains('item-name')};
        targets.push(target);byNode.set(el,target);
      }
      for(const el of document.querySelectorAll('header,#warning,.countdown>*,.dates>*,.hero-tools,.scene-button,.toolbar button,.box,.bag-label,.item button.ib,.tally,.group-head .ib,.toggle,.scribble,#finder,#chips,.end-actions,.route,.notehead .ib,#packed,#percent,.qty')){
        if(el.id==='packed'||el.id==='percent'){
          range.selectNodeContents(el);
          const text=range.getBoundingClientRect();
          if(visible(text))quiet.push(text);
          continue;
        }
        const rect=el.getBoundingClientRect();
        if(visible(rect))quiet.push(rect);
      }
      const n=countFor(scene,w,h);
      if(pool.length>n)pool.length=n;
      while(pool.length<n)pool.push(make(pool.length,n));
    }

    function make(i,n) {
      const up=scene==='coast',insect=scene==='alpine';
      const layer=random();
      const r=({japan:5.2+5.6*layer,coast:4.8+7.5*layer,alpine:9+4.2*layer,city:3.2+3.6*layer})[scene];
      const p={
        x:between(4,w-4),y:n?(i+random())*h/n:(up?h+24:-24),
        r:r*(w<550?.83:1),phase:random()*tau,tilt:between(-.8,1),angle:0,
        pace:between(31,48)+layer*14,wind:between(-13,10),
        alpha:insect?.94:.5+.44*layer,color:random(),burst:0,rest:0,
        age:n?1:0,perch:null,seek:null,cool:0,kick:0,vx:0,vy:0,
        aim:insect?between(1,5):0
      };
      if(insect){
        p.vx=between(-38,38);p.vy=between(-25,25);
        if(!n){p.x=random()<.5?-10:w+10;p.y=between(20,h-20);}
      }
      // Open each scene mid-motion so a first landing is visible quickly.
      if(n && i<2 && scene!=='city'){
        const t=i===0?(targets.find(a=>a.hero)||targets[0]):targets.find(a=>!a.hero&&!a.small);
        if(t && (i===0||t!==targets[0])){
          const point=landing(t,up,between(.23,.82));
          const at=contact(t,point,p.r,up);
          if(at){
            p.x=at.x;p.y=at.y;
            if(!up && i===0) { p.perch=point;p.rest=between(2.8,4.2); }
            else { p.seek=point;p.y+=up?48:-44;p.aim=1.25; }
          }
        }
      }
      return p;
    }
    function lift(p) {
      p.perch=null;p.seek=null;p.cool=1.5;
      p.vx=(random()<.5?-1:1)*between(35,72);
      p.vy=scene==='alpine'?-72:-56;
      p.kick=.78;p.aim=between(3,6);
    }
    function approach(p,dt,up,insect) {
      const at=contact(byNode.get(p.seek.el),p.seek,p.r,up);
      if(!at || abs(at.y-p.y)>max(180,h*.45) || at.y<4||at.y>h-6){
        p.seek=null;return;
      }
      const remain=max(dt,p.aim);
      p.x+=(at.x-p.x)*dt/remain;
      p.y+=(at.y-p.y)*dt/remain;
      p.x+=sin(6*clock+p.phase)*min(1,remain)*dt*(insect?32:10);
      p.angle=limit((at.x-p.x)*.012,-.62,.62);
      p.aim-=dt;
      if(p.aim<=0){
        p.perch=p.seek;p.seek=null;
        p.rest=up?between(.25,.65):between(2.4,4.5);
        p.x=at.x;p.y=at.y;
      }
    }
    function flutter(p,dt) {
      p.aim-=dt;
      if(p.aim<=0) {
        const nearby=targets.filter(t=>t.top>15&&t.top<h-5 &&
          abs(t.top-p.y)<min(h*.38,200) && p.x>t.left-190&&p.x<t.right+190&&
          !pool.some(a=>(a.perch||a.seek)?.el===t.el));
        const choice=nearby[floor(random()*nearby.length)];
        if(choice)p.seek=landing(choice,false);
        p.aim=between(1.6,3.3);
      }
      const wave=clock+p.phase;
      const turn=limit((w*.5-p.x)/(w*.45),-1,1);
      const rise=limit((h*.48-p.y)/(h*.44),-1,1);
      p.vx+=dt*(turn*42+sin(.72*wave+p.phase)*65+cos(2.3*wave)*28-p.vx)*2;
      p.vy+=dt*(rise*39+cos(1.6*wave)*44+sin(5*wave)*38-p.vy)*2.7;
      p.angle=limit(p.vx*.012,-.82,.82);
      p.x+=p.vx*dt;p.y+=p.vy*dt;
    }
    function tick(p,dt) {
      const up=scene==='coast',insect=scene==='alpine';
      p.age+=dt;p.cool=max(0,p.cool-dt);
      if(p.burst>0) {
        p.burst-=dt;
        return p.burst>0;
      }
      if(p.perch){
        const at=contact(byNode.get(p.perch.el),p.perch,p.r,up);
        if(!at)return false;
        p.x=at.x;p.y=at.y;
        p.rest-=dt;
        if(p.rest<=0){
          if(up){p.burst=.38;p.perch=null;}
          else lift(p);
        }
        return true;
      }
      if(p.seek){
        approach(p,dt,up,insect);
        return true;
      }
      if(insect)flutter(p,dt);
      else if(scene==='city'){
        p.y-=dt*p.pace*.32;
        p.x+=dt*(7+4*sin(clock+p.phase));
      } else {
        const lead=up?-p.r:.52*p.r;
        const before=p.y+lead;
        const wave=sin(clock*(up?1.8:1.35)+p.phase);
        const drift=up?wave*10:wave*23+p.wind+sin(clock*.6)*13;
        p.x+=dt*(drift+p.kick*p.vx);
        p.y+=dt*((up?-1:1)*p.pace*(1-.21*wave)+p.kick*(p.vy-p.pace)*1.32);
        p.kick=max(0,p.kick-dt);
        if(!p.cool) {
          const t=hit(targets,p.x,before,p.y+lead,up);
          if(t&&!pool.some(a=>a.perch?.el===t.el&&abs(p.x-a.x)<34)){
            p.perch={el:t.el,offset:floor(p.x-t.left)};
            p.rest=up?between(.22,.55):between(2.7,5.4);
          }
        }
      }
      return p.y>-32&&p.y<h+32&&p.x>-32&&p.x<w+32;
    }
    function drawPlane(dt) {
      if(!flight)return;
      const {w,h}=flight;
      const duration=limit(w/141,4.8,9);
      flyTime=(flyTime+dt)%(duration+4.2);
      if(flyTime>duration && flyTime-dt>duration)return;
      sky.clearRect(0,0,w,h);
      if(flyTime>duration)return;
      const size=limit(w/968,.61,1.16);
      const x=-38*size+(w+212*size)*flyTime/duration;
      const {y,slope}=flightPath(w,flight,x);
      plane(sky,x,y,slope,size,clock);
    }
    function frame(now) {
      raf=requestAnimationFrame(frame);
      if(prev&&!dirty&&now-prev<1000/40-1)return;
      const dt=prev?min(.06,(now-prev)/1000):1/60;
      prev=now;clock+=dt;
      if(dirty)measure();
      ctx.clearRect(0,0,w,h);
      if(scene==='city')drawPlane(dt);
      for(let i=0;i<pool.length;i++){
        const p=pool[i];
        if(!tick(p,dt)){pool[i]=make();continue;}
        let alpha=opacityAt(p,quiet)*min(1,p.age*2);
        if(!p.perch){
          alpha*=p.alpha;
          // Passing behind letters is quieter than drawing over their faces.
          if(!p.seek && targets.some(t=>p.x>=t.left&&p.x<t.right&&p.y>=t.top&&p.y<t.bottom))alpha*=.24;
        }
        if(alpha<.02)continue;
        ctx.save();ctx.globalAlpha=alpha;ctx.translate(p.x,p.y);
        sprites[scene](ctx,p,clock);
        ctx.restore();
      }
    }
    function stir(event){
      if(!raf||dialog.open)return;
      for(const p of pool){
        const dx=p.x-event.clientX,dy=p.y-event.clientY;
        if(dx*dx+dy*dy>(p.r+12)**2)continue;
        if(scene==='coast'&&!p.burst){p.burst=.38;p.perch=p.seek=null;}
        else if(p.perch || (scene==='alpine'&&!p.cool))lift(p);
      }
    }
    function reconcile(){
      const active=enabled&&Object.hasOwn(density,scene)&&!reduced();
      const play=active&&!document.hidden&&!dialog.open;
      if(!play){
        cancelAnimationFrame(raf);raf=prev=0;
      }
      if(!active) {
        flyTime=.42;pool=[];targets=[];byNode.clear();quiet=[];flight=null;
        jet.remove();canvas.hidden=true;
        canvas.width=jet.width=1;
      } else if(play){
        canvas.hidden=false;invalidate();
        if(!raf)raf=requestAnimationFrame(frame);
      }
    }
    function configure(key,on) {
      if(key!==scene){
        scene=key;pool=[];flyTime=.42;clock=0;
        if(scene!=='city')jet.remove();
      }
      enabled=on;
      reconcile();
    }
    const relayout=()=>{profiles=new WeakMap();invalidate();};
    window.addEventListener('resize',relayout);
    window.addEventListener('scroll',invalidate,{passive:true});
    document.addEventListener('pointermove',stir,{passive:true});
    document.addEventListener('pointerdown',stir,{passive:true});
    document.addEventListener('visibilitychange',reconcile);
    if(media.addEventListener)media.addEventListener('change',reconcile);
    else media.addListener(reconcile);
    document.fonts?.ready.then(relayout);
    document.fonts?.addEventListener('loadingdone',relayout);
    new MutationObserver(invalidate).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
    new MutationObserver(reconcile).observe(dialog,{attributes:true,attributeFilter:['open']});
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(invalidate).observe(main);
    return {configure,reduced};
  }
  return {attach,contours,surfaceAt,hit,landing,contact,opacityAt,flightPath,countFor};
})();
if(typeof module!=='undefined')module.exports=PackScenes;
