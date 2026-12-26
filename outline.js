// Turns any picture into a colouring page: black lines on a clear background, W x H. Runs on the device; nothing is sent anywhere.
window.Outline=(()=>{
const INK=[28,28,28];
// average over a square of side 2r+1, run twice so it is close to a soft blur
function blur(src,w,h,r){
  let a=src, b=new Float32Array(w*h);
  for(let pass=0;pass<2;pass++){
    const mid=new Float32Array(w*h), n=2*r+1;
    for(let y=0;y<h;y++){ const o=y*w; let s=a[o]*(r+1); for(let i=1;i<=r;i++) s+=a[o+Math.min(w-1,i)];
      for(let x=0;x<w;x++){ mid[o+x]=s/n; s+=a[o+Math.min(w-1,x+r+1)]-a[o+Math.max(0,x-r)] } }
    for(let x=0;x<w;x++){ let s=mid[x]*(r+1); for(let i=1;i<=r;i++) s+=mid[Math.min(h-1,i)*w+x];
      for(let y=0;y<h;y++){ b[y*w+x]=s/n; s+=mid[Math.min(h-1,y+r+1)*w+x]-mid[Math.max(0,y-r)*w+x] } }
    a=b; b=new Float32Array(w*h);
  }
  return a;
}
// Slow part, done once per picture: how much darker each pixel is than its surroundings.
function prepare(image,W,H){
  const iw=image.naturalWidth||image.width, ih=image.naturalHeight||image.height; if(!iw||!ih) throw Error('empty picture');
  const k=Math.min(W/iw,H/ih), w=Math.max(1,Math.round(iw*k)), h=Math.max(1,Math.round(ih*k)), N=w*h;
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true}); g.fillStyle='#fff'; g.fillRect(0,0,w,h); g.imageSmoothingQuality='high'; g.drawImage(image,0,0,w,h);
  const px=g.getImageData(0,0,w,h).data; c.width=0;
  let white=0; for(let i=0;i<N*4;i+=4){ const lo=Math.min(px[i],px[i+1],px[i+2]); if(lo>232) white++ }
  const photo=white<N*.3;                                   // drawings are mostly white paper
  const score=new Float32Array(N), lum=new Float32Array(N);
  for(let ch=0;ch<3;ch++){                                  // each colour on its own, so red beside green still gets a line
    let v=new Float32Array(N); for(let i=0;i<N;i++) v[i]=px[i*4+ch];
    if(photo) v=blur(v,w,h,2);
    const near=blur(v,w,h,photo?5:4);
    for(let i=0;i<N;i++){ lum[i]+=v[i]/3; score[i]=Math.max(score[i],near[i]-v[i]) }
  }
  const wide=blur(lum,w,h,26), cut=photo?9:20;              // thick dark lines would come out hollow, so fill them in
  for(let i=0;i<N;i++) if(lum[i]<110) score[i]=Math.max(score[i],(wide[i]-lum[i])*cut/55);
  return {W,H,w,h,photo,cut,score};
}
// Quick part, run again whenever the slider moves. detail: 0 = few lines, 1 = many.
function draw({W,H,w,h,photo,cut,score},detail=.5){
  const N=w*h, c0=cut*2**((.5-detail)*(photo?4:2)), soft=c0*.5, a=new Uint8ClampedArray(N);
  for(let i=0;i<N;i++) a[i]=128+(score[i]-c0)/soft*255;
  const seen=new Uint8Array(N), q=new Int32Array(N), speck=photo?150:30;   // seen: 1 = line, 2 = speck to drop
  for(let s=0;s<N;s++){ if(seen[s]||a[s]<=110) continue;
    let i=0,n=1; q[0]=s; seen[s]=1;
    while(i<n){ const p=q[i++], x=p%w, y=(p/w)|0;
      for(let dy=-1;dy<2;dy++) for(let dx=-1;dx<2;dx++){ const X=x+dx,Y=y+dy,t=Y*w+X; if(X>=0&&X<w&&Y>=0&&Y<h&&!seen[t]&&a[t]>110){seen[t]=1;q[n++]=t} } }
    if(n<speck) for(let j=0;j<n;j++) seen[q[j]]=2;
  }
  const img=new ImageData(w,h), d=img.data;
  for(let i=0;i<N;i++){ const x=i%w;
    if(seen[i]===1||seen[i]!==2&&(x&&seen[i-1]===1||x<w-1&&seen[i+1]===1||seen[i-w]===1||seen[i+w]===1)){ d.set(INK,i*4); d[i*4+3]=a[i] } }
  const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), l=(W-w)>>1, t=(H-h)>>1;
  g.putImageData(img,l,t);
  if(photo){ g.strokeStyle=`rgb(${INK})`; g.lineWidth=7; g.strokeRect(l+3.5,t+3.5,w-7,h-7) }   // a frame, so the edges can be filled
  return c;
}
return {prepare,draw};
})();
