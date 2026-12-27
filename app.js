{
const $=id=>document.getElementById(id), W=1000, H=1071;   // every picture is this size
let now=0, page=PAGES[0];
const COLOURS=[['Red','#e53935'],['Orange','#fb8c00'],['Yellow','#fdd835'],['Lime','#9ccc3c'],['Green','#43a047'],['Turquoise','#1fbfb0'],['Blue','#1e9be8'],['Navy','#1f3a93'],
  ['Purple','#8e44ad'],['Pink','#f06fae'],['Peach','#ffcba4'],['Tan','#c98d5e'],['Brown','#8d5a34'],['Grey','#9aa3ab'],['Black','#222222'],['Rainbow','rainbow']];
const SIZE={crayon:38,brush:44,eraser:84};           // in picture units (the picture is 1000 wide)
let colour='#e53935', tool='crayon', lastPaintTool='crayon';

// ---- picture and layers
$('logo').innerHTML=['Toddler','Draw'].map((w,r)=>'<b>'+[...w].map((l,i)=>`<i style="color:${['#e53935','#fb8c00','#43a047','#1e88e5','#8e44ad','#f0569f','#fb8c00'][(i+r*3)%7]};transform:rotate(${[-5,3,-2,4,-3,2,5][i]}deg)">${l}</i>`).join('')+'</b>').join('');
$('paper').style.setProperty('--ar',W/H);
$('art').setAttribute('viewBox',`0 0 ${W} ${H}`);
const cv=$('paint'), base=document.createElement('canvas');
for(const c of [cv,base]){c.width=W;c.height=H}
const cx=cv.getContext('2d'), bx=base.getContext('2d');  // base = picture as it was before the current stroke
cx.lineCap=cx.lineJoin='round';

// ---- areas for the paint bucket: every pixel gets the number of the outlined area it belongs to
const areaMaps={};
function areasOf(page){ if(areaMaps[page.id]) return areaMaps[page.id];
  const c=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d',{willReadFrequently:true});
  if(page.img) for(const [x,y] of [[0,0],[-2,0],[2,0],[0,-2],[0,2],[-1,-1],[1,1],[-1,1],[1,-1]]) g.drawImage(page.img,x,y);   // thicker lines close small gaps
  else {g.fill(new Path2D(page.lines),'evenodd');g.lineWidth=8;g.lineCap='round';g.stroke(new Path2D(page.extra||''))}
  const px=g.getImageData(0,0,W,H).data, N=W*H, map=new Int16Array(N), q=new Int32Array(N), box=[null];
  for(let i=0;i<N;i++) if(px[i*4+3]>110) map[i]=-1;
  for(let s=0;s<N;s++){ if(map[s]) continue;
    let a=0,b=1; const id=box.length; q[0]=s; map[s]=id;
    while(a<b){const p=q[a++],x=p%W;
      for(const n of [x?p-1:-1,x<W-1?p+1:-1,p-W,p+W]) if(n>=0&&n<N&&!map[n]){map[n]=id;q[b++]=n}}
    if(b<60){for(let i=0;i<b;i++)map[q[i]]=-1; continue}   // specks count as line
    box.push([W,H,0,0]);
  }
  let a=0,b=0; for(let i=0;i<N;i++) if(map[i]>0) q[b++]=i;    // grow areas under the lines, so no white shows
  while(a<b){const p=q[a++],x=p%W;
    for(const n of [x?p-1:-1,x<W-1?p+1:-1,p-W,p+W]) if(n>=0&&n<N&&map[n]===-1){map[n]=map[p];q[b++]=n}}
  for(let i=0;i<N;i++){const B=box[map[i]],x=i%W,y=(i/W)|0; if(!B)continue;
    if(x<B[0])B[0]=x;if(y<B[1])B[1]=y;if(x>B[2])B[2]=x;if(y>B[3])B[3]=y}
  return areaMaps[page.id]={map,box};
}

// ---- undo and redo: keep only the rectangle that changed
// Each picture keeps its own drawing and its own undo steps while the app is open.
const books=PAGES.map(()=>({past:[],future:[],art:null})); let {past,future}=books[0], dirty=null;
const bytes=()=>books.reduce((s,b)=>[...b.past,...b.future].reduce((t,e)=>t+e.img.data.length,s),0);
function remember(e){past.push(e);future.length=0;if(past.length>60) past.shift();
  for(const b of books) if(b.past!==past) while(bytes()>9e7&&(b.past.length||b.future.length)) (b.past.length?b.past:b.future).shift();
  while(past.length>1&&bytes()>9e7) past.shift(); buttons()}
function buttons(){$('undo').disabled=!past.length;$('redo').disabled=!future.length}
function sync(x,y,w,h){bx.clearRect(x,y,w,h);bx.drawImage(cv,x,y,w,h,x,y,w,h)}
function commit(){ if(!dirty) return;
  const x=Math.max(0,Math.floor(dirty[0])),y=Math.max(0,Math.floor(dirty[1])),w=Math.min(W,Math.ceil(dirty[2]))-x,h=Math.min(H,Math.ceil(dirty[3]))-y;
  dirty=null; if(w<1||h<1) return;
  remember({x,y,img:bx.getImageData(x,y,w,h)}); sync(x,y,w,h);
}
function step(from,to){ commit(); const e=from.pop(); if(!e) return;
  const w=e.img.width,h=e.img.height; to.push({x:e.x,y:e.y,img:cx.getImageData(e.x,e.y,w,h)});
  cx.putImageData(e.img,e.x,e.y); bx.putImageData(e.img,e.x,e.y); buttons();
}
const undo=()=>step(past,future), redo=()=>step(future,past);

// ---- colours and the waxy crayon grain
const rgbOf=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
function hsl(h){const f=n=>{const k=(n+h/30)%12;return Math.round(255*(.55-.42*Math.max(-1,Math.min(k-3,9-k,1))))};return [f(0),f(8),f(4)]}
const T=256, noise=(()=>{ // soft paper bumps that tile
  const r=Float32Array.from({length:T*T},Math.random), o=new Float32Array(T*T);
  for(let y=0;y<T;y++)for(let x=0;x<T;x++){let s=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)s+=r[((y+j+T)%T)*T+(x+i+T)%T];o[y*T+x]=s/9}
  return o})();
const grains={};
function grain(rgb,cut){const k=rgb+'/'+cut; if(grains[k]) return grains[k];
  const c=document.createElement('canvas');c.width=c.height=T;const g=c.getContext('2d'),d=g.createImageData(T,T);
  for(let i=0;i<T*T;i++){d.data.set(rgb,i*4);d.data[i*4+3]=Math.max(0,Math.min(255,(noise[i]-cut)*3200))}
  g.putImageData(d,0,0); return grains[k]=cx.createPattern(c,'repeat')}
const inkFor=s=>s.colour==='rainbow'?hsl(Math.round((s.dist/3)%360/15)*15%360):rgbOf(s.colour);

// ---- drawing: every finger draws, so a resting palm never blocks the crayon
const fingers=new Map();
function line(s,x0,y0,qx,qy,x1,y1){
  const size=SIZE[s.tool]/s.zoom, go=(w,style)=>{cx.lineWidth=w;cx.strokeStyle=style;cx.beginPath();cx.moveTo(x0,y0);cx.quadraticCurveTo(qx,qy,x1,y1);cx.stroke()};
  cx.globalCompositeOperation=s.tool==='eraser'?'destination-out':'source-over';
  if(s.tool==='crayon'){const c=inkFor(s);for(const [cut,w] of [[.52,size],[.41,size*.78]]){const p=grain(c,cut);p.setTransform(new DOMMatrix([1,0,0,1,s.ox,s.oy]));go(w,p)}}
  else go(size,s.tool==='eraser'?'#000':`rgb(${inkFor(s)})`);
  cx.globalCompositeOperation='source-over';
  const r=size/2+2; dirty=dirty||[W,H,0,0];
  dirty=[Math.min(dirty[0],x0-r,x1-r,qx-r),Math.min(dirty[1],y0-r,y1-r,qy-r),Math.max(dirty[2],x0+r,x1+r,qx+r),Math.max(dirty[3],y0+r,y1+r,qy+r)];
}
const at=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]};
function fill(x,y){
  const areas=areasOf(page), id=areas.map[Math.min(H-1,Math.max(0,y|0))*W+Math.min(W-1,Math.max(0,x|0))]; if(id<1) return;
  commit(); const [l,t,r,b]=areas.box[id], w=r-l+1,h=b-t+1, before=cx.getImageData(l,t,w,h), after=new ImageData(new Uint8ClampedArray(before.data),w,h), d=after.data;
  const flat=colour==='rainbow'?null:rgbOf(colour); let changed=false;
  const band=flat?null:Array.from({length:360},(_,i)=>hsl(i));
  for(let j=0;j<h;j++)for(let i=0;i<w;i++) if(areas.map[(t+j)*W+l+i]===id){
    const c=flat||band[(i+j)/(w+h)*300|0], k=(j*w+i)*4;
    if(d[k]!==c[0]||d[k+1]!==c[1]||d[k+2]!==c[2]||d[k+3]!==255){changed=true;d[k]=c[0];d[k+1]=c[1];d[k+2]=c[2];d[k+3]=255}}
  if(changed){cx.putImageData(after,l,t);bx.putImageData(after,l,t);remember({x:l,y:t,img:before})}
  const p=document.createElement('div');p.className='pop';p.style.cssText=`left:${x/W*100}%;top:${y/H*100}%;border-color:${flat?colour:'#ffb300'}`;p.onanimationend=()=>p.remove();
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('paper').append(p);
}
cv.addEventListener('pointerdown',e=>{ if(e.button>0) return; e.preventDefault(); const [x,y]=at(e);
  try{cv.setPointerCapture(e.pointerId)}catch{}
  if(touchDown(e)) return;
  last=[x/W,y/H];
  if(!moving&&tool==='bucket'){ if(e.pointerType!=='touch') return fill(x,y);
    pour(); tap={id:e.pointerId,x,y,timer:setTimeout(pour,TOGETHER)}; return }   // wait a moment, in case this is the start of a pinch
  if(moving){ if(!drag) drag={id:e.pointerId,x:e.clientX,y:e.clientY}; return }
  const s={tool,colour,zoom,x,y,mx:x,my:y,dist:0,ox:Math.random()*T,oy:Math.random()*T}; fingers.set(e.pointerId,s); line(s,x,y,x,y,x+.1,y);
});
cv.addEventListener('pointermove',e=>{
  const t=touches.get(e.pointerId); if(t){t.x=e.clientX;t.y=e.clientY}
  if(pinch){ if(pinch.ids.includes(e.pointerId)) pinchMove(); return }
  if(drag){ if(drag.id===e.pointerId){pan(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY} return }
  const s=fingers.get(e.pointerId); if(!s) return;
  const ev=e.getCoalescedEvents?.()||[];
  for(const p of ev.length?ev:[e]){const [x,y]=at(p),d=Math.hypot(x-s.x,y-s.y); if(d<1.5) continue;
    s.dist+=d; const mx=(s.x+x)/2,my=(s.y+y)/2; line(s,s.mx,s.my,s.x,s.y,mx,my); Object.assign(s,{x,y,mx,my})}
});
const lift=e=>{ touches.delete(e.pointerId); if(free===e.pointerId) free=null; if(pinch?.ids.includes(e.pointerId)) pinchEnd();
  if(tap?.id===e.pointerId) e.type==='pointerup'?pour():dropTap();
  if(drag?.id===e.pointerId) drag=null; const s=fingers.get(e.pointerId); if(!s) return; line(s,s.mx,s.my,s.x,s.y,s.x,s.y); fingers.delete(e.pointerId); if(!fingers.size) commit()};
for(const n of ['pointerup','pointercancel','lostpointercapture']) cv.addEventListener(n,lift);

// ---- zoom: the sheet grows inside the paper, and the brush keeps its size on screen
const ZOOMS=[1,1.5,2.2,3.2]; let zoom=1, ox=0, oy=0, moving=false, drag=null, last=[.5,.5];   // ox, oy: corner of the view, 0 to 1 of the picture
function place(){ const m=1-1/zoom; ox=Math.min(m,Math.max(0,ox)); oy=Math.min(m,Math.max(0,oy));
  $('sheet').style.cssText=`width:${zoom*100}%;height:${zoom*100}%;left:${-ox*zoom*100}%;top:${-oy*zoom*100}%`;
  $('zout').disabled=zoom===ZOOMS[0]; $('zin').disabled=zoom===ZOOMS.at(-1); $('hand').disabled=zoom===1; if(zoom===1&&!pinch) moving=false;
  $('hand').setAttribute('aria-pressed',moving); $('paper').classList.toggle('move',moving) }
function zoomTo(z){ // aim at the last spot touched if it is in view, otherwise the middle
  const v=1/zoom, seen=last[0]>=ox&&last[0]<=ox+v&&last[1]>=oy&&last[1]<=oy+v, [cx0,cy0]=z>zoom&&seen?last:[ox+v/2,oy+v/2];
  zoom=z; ox=cx0-.5/z; oy=cy0-.5/z; place() }
const zoomBy=d=>{const z=d>0?ZOOMS.find(z=>z>zoom+.01):ZOOMS.findLast(z=>z<zoom-.01); if(z) zoomTo(z)};   // a pinch can stop between these steps
function pan(dx,dy){const r=cv.getBoundingClientRect(); ox-=dx/r.width; oy-=dy/r.height; place()}
$('zin').onclick=()=>zoomBy(1); $('zout').onclick=()=>zoomBy(-1); $('hand').onclick=()=>{moving=!moving;place()};
$('paper').addEventListener('wheel',e=>{e.preventDefault(); if(e.ctrlKey) zoomAt(zoom*Math.exp(-Math.max(-25,Math.min(25,e.deltaY))*.012),e.clientX,e.clientY); else if(zoom>1) pan(-e.deltaX,-e.deltaY)},{passive:false});

// ---- pinch: two fingers that land together zoom and move the picture. A finger that joins later draws, so a resting palm still never zooms.
const TOGETHER=350, touches=new Map(); let pinch=null, tap=null, free=null;   // free: the finger left over after a pinch, which waits for a partner and does not draw
const dropTap=()=>{clearTimeout(tap?.timer); tap=null}, pour=()=>{const t=tap; dropTap(); if(t) fill(t.x,t.y)};
const frame=()=>{const r=$('paper').getBoundingClientRect(),b=$('paper').clientLeft; return {l:r.left+b,t:r.top+b,w:r.width-2*b,h:r.height-2*b}};
function aim(z,px,py,u,v){ zoom=Math.min(ZOOMS.at(-1),Math.max(1,z)); if(zoom<1.04) zoom=1; ox=px-u/zoom; oy=py-v/zoom; place() }   // puts picture point px,py at u,v in the frame
function zoomAt(z,x,y){const f=frame(),u=(x-f.l)/f.w,v=(y-f.t)/f.h; last=[ox+u/zoom,oy+v/zoom]; aim(z,...last,u,v)}
function touchDown(e){ // true when this finger belongs to a pinch
  if(e.pointerType!=='touch') return false;
  if(e.isPrimary){touches.clear(); pinch=free=null}   // the first finger down, so any other we remember has gone
  const t={x:e.clientX,y:e.clientY,at:e.timeStamp}; touches.set(e.pointerId,t);
  if(pinch) return true;
  const other=[...touches.keys()].find(id=>id!==e.pointerId&&(id===free||moving||(touches.size===2&&t.at-touches.get(id).at<TOGETHER&&!drawnFar(id))));
  if(other===undefined) return false;
  if(fingers.has(other)){fingers.delete(other); if(!fingers.size) unpaint()}   // wipe the dot the first finger made
  dropTap(); drag=null; free=null;
  const a=touches.get(other), f=frame(), u=((a.x+t.x)/2-f.l)/f.w, v=((a.y+t.y)/2-f.t)/f.h;
  pinch={ids:[other,e.pointerId],f,zoom,gap:Math.max(30,Math.hypot(a.x-t.x,a.y-t.y)),px:ox+u/zoom,py:oy+v/zoom}; return true }
const drawnFar=id=>(fingers.get(id)?.dist||0)*cv.getBoundingClientRect().width/W>40;
function unpaint(){ if(!dirty) return; const x=Math.max(0,Math.floor(dirty[0])),y=Math.max(0,Math.floor(dirty[1])),w=Math.min(W,Math.ceil(dirty[2]))-x,h=Math.min(H,Math.ceil(dirty[3]))-y;
  dirty=null; if(w>0&&h>0) cx.putImageData(bx.getImageData(x,y,w,h),x,y) }
function pinchMove(){ const [a,b]=pinch.ids.map(id=>touches.get(id)), {f}=pinch;
  aim(pinch.zoom*Math.max(30,Math.hypot(a.x-b.x,a.y-b.y))/pinch.gap,pinch.px,pinch.py,((a.x+b.x)/2-f.l)/f.w,((a.y+b.y)/2-f.t)/f.h) }
function pinchEnd(){ last=[pinch.px,pinch.py]; free=pinch.ids.find(id=>touches.has(id))??null; pinch=null; place() }
let grip=1;   // Safari on a Mac reports a trackpad pinch as its own kind of event
document.addEventListener('gesturestart',()=>{grip=zoom});
document.addEventListener('gesturechange',e=>{e.preventDefault(); if(!navigator.maxTouchPoints&&$('paper').contains(e.target)) zoomAt(grip*e.scale,e.clientX,e.clientY)});

const artOf=p=>p.img?`<image width="${W}" height="${H}" href="${p.src}"/>`:`<path fill-rule="evenodd" d="${p.lines}"/><path d="${p.extra||''}" fill="none" stroke="#1c1c1c" stroke-width="8" stroke-linecap="round"/>`;

// ---- next and back, looping round at both ends
function open(n,dir){
  commit(); fingers.clear(); drag=null; pinch=null; free=null; dropTap();
  const c=document.createElement('canvas'); c.width=W;c.height=H; c.getContext('2d').drawImage(cv,0,0); if(dir){ if(books[now].art) books[now].art.width=0; books[now].art=c }
  now=(n+PAGES.length)%PAGES.length; page=PAGES[now]; const b=books[now]; past=b.past; future=b.future;
  for(const g of [cx,bx]){g.clearRect(0,0,W,H); if(b.art) g.drawImage(b.art,0,0)}
  $('art').innerHTML=artOf(page);
  cv.setAttribute('aria-label',`${page.name}, picture ${now+1} of ${PAGES.length}`);
  zoom=1; ox=oy=0; last=[.5,.5]; moving=false; place(); buttons();
  const sh=$('sheet'); sh.classList.remove('in'); if(dir){sh.offsetWidth; sh.style.setProperty('--from',dir*40+'px'); sh.classList.add('in')}
  setTimeout(()=>areasOf(PAGES[now]),260);
}
$('next').onclick=()=>open(now+1,1); $('back').onclick=()=>open(now-1,-1);

// ---- buttons
$('cols').innerHTML=COLOURS.map(([n,c])=>`<button role="radio" aria-label="${n}" title="${n}" data-c="${c}"><i style="--b:${c==='rainbow'?'conic-gradient(#e53935,#fdd835,#43a047,#1e9be8,#8e44ad,#e53935)':c}"></i></button>`).join('');
function show(){
  document.body.style.setProperty('--c',colour==='rainbow'?'url(#rb)':colour);
  for(const b of $('cols').children) b.setAttribute('aria-checked',b.dataset.c===colour);
  for(const b of $('tools').children) b.setAttribute('aria-checked',b.dataset.t===tool);
}
$('cols').addEventListener('click',e=>{const b=e.target.closest('button'); if(!b) return; colour=b.dataset.c; if(tool==='eraser') tool=lastPaintTool; moving=false; place(); show()});
$('tools').addEventListener('click',e=>{const b=e.target.closest('button'); if(!b) return; tool=b.dataset.t; if(tool!=='eraser') lastPaintTool=tool; moving=false; place(); show()});
$('undo').onclick=undo; $('redo').onclick=redo;
$('again').onclick=()=>{commit(); const before=cx.getImageData(0,0,W,H); if(!before.data.some(v=>v)) return; cx.clearRect(0,0,W,H);bx.clearRect(0,0,W,H);remember({x:0,y:0,img:before})};
addEventListener('keydown',e=>{ if(!(e.metaKey||e.ctrlKey)||$('picks').open) return; const k=e.key.toLowerCase();
  if(k==='z'){e.preventDefault();e.shiftKey?redo():undo()} else if(k==='y'){e.preventDefault();redo()}});
for(const n of ['touchstart','touchmove']) cv.addEventListener(n,e=>e.preventDefault(),{passive:false});
for(const n of ['gesturestart','contextmenu','dblclick']) document.addEventListener(n,e=>e.preventDefault());
show(); open(0,0);

// ---- the picture chooser: pick one, add one from this device, or paste a link to one
// Added pictures are kept on this device only, in the browser's own storage.
const store=(()=>{ let db; const ready=()=>db||(db=new Promise((ok,no)=>{const r=indexedDB.open('toddler-draw',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('pictures',{keyPath:'id',autoIncrement:true}); r.onsuccess=()=>ok(r.result); r.onerror=()=>no(r.error)}));
  const run=async(mode,f)=>{const t=(await ready()).transaction('pictures',mode), r=f(t.objectStore('pictures')); return new Promise((ok,no)=>{t.oncomplete=()=>ok(r.result); t.onerror=t.onabort=()=>no(t.error)})};
  return {all:()=>run('readonly',s=>s.getAll()), add:v=>run('readwrite',s=>s.add(v)), remove:id=>run('readwrite',s=>s.delete(id))} })();
const loadImage=(src,cors)=>new Promise((ok,no)=>{const i=new Image(); if(cors) i.crossOrigin='anonymous'; i.onload=()=>ok(i); i.onerror=()=>no(Error('could not load')); i.src=src});
async function addPage({key,name,src}){ const img=await loadImage(src);
  PAGES.push({id:'mine-'+(key??'tmp'+Math.random()),key,name,src,img}); books.push({past:[],future:[],art:null}) }
function removePage(i){ const p=PAGES[i]; if(p.key!=null) store.remove(p.key).catch(()=>{});
  if(i===now) open(i-1,-1);
  PAGES.splice(i,1); const [b]=books.splice(i,1); if(b.art) b.art.width=0; delete areaMaps[p.id]; if(i<now) now--;
  cv.setAttribute('aria-label',`${page.name}, picture ${now+1} of ${PAGES.length}`) }

let turn=0, proof=null;                                    // turn: only the newest link or upload may change the screen
const say=t=>$('note').textContent=t, view=v=>{for(const id of ['mine','look']) $(id).hidden=id!==v; $('scroll').scrollTop=0};
const make=(tag,cls,html,label)=>{const e=document.createElement(tag); e.className=cls; e.innerHTML=html||''; if(label) e.setAttribute('aria-label',label); return e};
function shelf(){ say(''); view('mine'); const g=$('mine'); g.textContent='';
  const add=make('button','tile add','<svg viewBox="0 0 32 32" fill="none" stroke="#2b3a4a" stroke-width="4" stroke-linecap="round"><path d="M16 6v20M6 16h20"/></svg>Add a photo'); add.onclick=()=>$('file').click(); g.append(add);
  PAGES.forEach((p,i)=>{ const card=make('div','card'), t=make('button','tile',`<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${artOf(p)}</svg>`,p.name);
    t.setAttribute('aria-current',i===now); t.onclick=()=>{$('picks').close(); if(i!==now) open(i,i>now?1:-1)}; card.append(t);
    if(p.img){ const bin=make('button','bin','<svg viewBox="0 0 24 24" fill="none" stroke="#b3261e" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>','Remove '+p.name);
      bin.onclick=()=>{ const ask=make('div','sure','Remove this picture?'), no=make('button','btn yes','Keep'), yes=make('button','btn','Remove');
        no.onclick=()=>ask.remove(); yes.onclick=()=>{removePage(PAGES.indexOf(p)); shelf()}; ask.append(no,yes); card.append(ask); no.focus() };
      card.append(bin) }
    g.append(card) }) }
$('pics').onclick=()=>{turn++; $('link').value=''; $('picks').showModal(); $('shut').focus(); shelf()};
$('shut').onclick=()=>$('picks').close(); $('picks').onclose=()=>{turn++; proof=null};

async function preview(src,name,cors,sorry='Sorry, that picture could not be opened. Please try another one.'){ const me=++turn; say('Making your colouring page…');
  try{ const img=await loadImage(src,cors); await new Promise(r=>setTimeout(r,30)); if(me!==turn) return;
    proof={name,art:Outline.prepare(img,W,H)}; $('detail').value=50; say(''); view('look'); redraw() }
  catch{ if(me===turn){ view('mine'); say(sorry) } } }
function redraw(){ const c=Outline.draw(proof.art,$('detail').value/100), g=$('proof').getContext('2d'); g.clearRect(0,0,W,H); g.drawImage(c,0,0); c.width=0 }
let due=0; $('detail').oninput=()=>{cancelAnimationFrame(due); due=requestAnimationFrame(()=>proof&&redraw())};
$('nope').onclick=()=>{proof=null; shelf()};
$('keep').onclick=async()=>{ if(!proof) return; const {name}=proof, src=$('proof').toDataURL('image/png'); proof=null; let key, kept=true;
  try{ key=await store.add({name,src}); navigator.storage?.persist?.().catch(()=>{}) }catch{ kept=false }
  await addPage({key,name,src}); open(PAGES.length-1,1);
  if(kept) $('picks').close(); else {shelf(); say('Your picture is ready, but this browser will not keep it after you close the app.')} };
$('file').onchange=async()=>{ const f=$('file').files[0]; $('file').value=''; if(!f) return; const url=URL.createObjectURL(f); await preview(url,'My picture'); URL.revokeObjectURL(url) };

// A pasted link is loaded straight from its website, and only when Get is pressed. Some websites do not let other pages copy their pictures.
$('find').onsubmit=e=>{ e.preventDefault(); let src=$('link').value.trim(); if(!src) return shelf(); $('link').blur();
  if(!/^data:image\//i.test(src)) src='https://'+src.replace(/^[a-z]+:\/\//i,'');
  shelf(); preview(src,'My picture',true,'That website would not share the picture. Save it to your photos, then tap Add a photo.') };

store.all().then(async list=>{ for(const p of list) await addPage({key:p.id,name:p.name,src:p.src}).catch(()=>{});
  cv.setAttribute('aria-label',`${page.name}, picture ${now+1} of ${PAGES.length}`) }).catch(()=>{});
}
