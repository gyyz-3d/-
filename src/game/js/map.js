function makePoints(){
 for(let id of [...siteGlyphs.keys(),...cityGlyphs.map((_,i)=>60+i)]){
  const glyph=id<60?siteGlyphs[id]:cityGlyphs[id-60];
  const color=({school:'#196f67',bike:'#007f85',bag:'#ab465a',heart:'#b43351',meal:'#bc602c',park:'#3261a1',water:'#2078a0',tree:'#438550',sport:'#388754',note:'#ab425b',pagoda:'#2d7c4d',dam:'#246486',track:'#b35636',museum:'#925134'})[glyph]||'#274755';
  points.push({id,x:w.markXY(id,0),y:w.markXY(id,1),name:cstring(w.mark(id,0)),detail:cstring(w.mark(id,1)),glyph,color,path:new Path2D(glyphs[glyph]||glyphs.pin)});
 }
}
function drawBase(ctx,X,Y,K,width,height){
 ctx.fillStyle='#b9cfc5';ctx.fillRect(0,0,width,height);
 if(width>240){
  const step=([50,100,250,500,1000,2000].find(n=>K*n>=48)||2000)*K;
  ctx.beginPath();ctx.lineWidth=.85;ctx.strokeStyle='#789d8d47';
  for(let x=(width/2-X*K)%step;x<width;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,height)}
  for(let y=(height/2+Y*K)%step;y<height;y+=step){ctx.moveTo(0,y);ctx.lineTo(width,y)}
  ctx.stroke();
 }
 const draw=(picture,x,y,w,h)=>{
  const left=(x-X)*K+width/2,top=(Y-y)*K+height/2;
  const a=clamp(-left,0,w*K),b=clamp(-top,0,h*K),c=clamp(width-left,0,w*K),d=clamp(height-top,0,h*K);
  if(c-a<.05||d-b<.05)return;
  const fx=picture.width/(w*K),fy=picture.height/(h*K);
  ctx.drawImage(picture,a*fx,b*fy,(c-a)*fx,(d-b)*fy,left+a,top+b,c-a,d-b);
 };
 draw(maps.surround,-1430,4188,3968,5120);
 draw(maps.map,-460,492,920,882);
}
function marker(ctx,p,x,y,r,active=false){
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle=active?'#008f7b':p.color;ctx.strokeStyle='white';ctx.lineWidth=active?2.4:r>8?1.55:1;
 ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
 ctx.fill();ctx.stroke();
 if(r>5.5){
  const f=r/16;ctx.scale(f,f);ctx.translate(-12,-12);ctx.lineWidth=2.1;
  ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(p.path);
 }
 ctx.restore();
}
function arrow(ctx,x,y,yaw,r){
 ctx.save();ctx.translate(x,y);ctx.rotate(yaw);ctx.scale(r/15,r/15);
 ctx.fillStyle='#11293699';ctx.beginPath();ctx.arc(0,0,16,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#dc512f';ctx.strokeStyle='#fffbf2';ctx.lineWidth=2.4;ctx.lineJoin='round';
 const tri=new Path2D('M0 -18L12 13L0 8L-12 13Z');
 ctx.fill(tri);ctx.stroke(tri);ctx.restore();
}
function fit(canvas){
 const {width,height}=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,2);
 if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
 }
 const ctx=canvas.getContext('2d',{alpha:false});ctx.setTransform(ratio,0,0,ratio,0,0);
 return [ctx,width,height];
}
class MiniMap{
 constructor(){this.canvas=$('mini');this.time=0}
 render(d,time){
  if(time-this.time<80)return;this.time=time;
  const [ctx,W,H]=fit(this.canvas);
  const x=d[128],y=d[129],yaw=d[131];
  let span=d[90]?640:225;if(d[84]===1)span*=1.35;if(d[122]||d[84]===3)span=Math.max(388,span+2.86*d[133]);
  let k=W/span;
  drawBase(ctx,x,y,k,W,H);
  const placed=[];
  for(let p of points){
   let px=W*.5+(p.x-x)*k,py=H*.5+(y-p.y)*k;
   if(px<-10||py<-10||px>W+10||py>H+10||dist2(W*.5-px,H*.5-py)<144)continue;
   if(placed.some(a=>dist2(a[0]-px,a[1]-py)<93))continue;
   placed.push([px,py]);marker(ctx,p,px,py,W>150?7:4.3);
  }
  for(let i=0;i<3;i++){
   const cars=readFloats(2,96);
   const px=W/2+(cars[32*i+12]-x)*k,py=H/2+(y-cars[32*i+13])*k;
   if(i!==d[88]&&px>0&&py>0&&px<W&&py<H)marker(ctx,{color:'#f9b856'},px,py,3.6);
  }
  arrow(ctx,W/2,H/2,yaw,W>150?14:10);
 }
}
class Atlas{
 constructor(){
  this.canvas=$('chart');this.focus=0;this.center=[0,0];this.scale=1;this.markers=[];
  const c=this.canvas,ptr=new Map();
  const pos=e=>{let r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  const separation=()=>{const [a,b]=ptr.values();return Math.max(10,Math.hypot(a[0]-b[0],a[1]-b[1]))};
  let dragging=0;
  c.onpointerdown=e=>{
   c.setPointerCapture(e.pointerId);ptr.set(e.pointerId,pos(e));
   if(ptr.size===1)dragging=0;
  };
  c.onpointermove=e=>{
   const p=pos(e);
   if(!ptr.has(e.pointerId)){this.roll(this.pick(...p));return}
   const prev=ptr.get(e.pointerId),gap=ptr.size>=2?separation():0;
   ptr.set(e.pointerId,p);dragging+=Math.hypot(p[0]-prev[0],p[1]-prev[1]);
   if(gap){let [a,b]=ptr.values();this.zoom(separation()/gap,(a[0]+b[0])/2,(a[1]+b[1])/2);dragging=10;return}
   for(const b of $('tabs').children)b.classList.remove('on');
   this.center[0]-=(p[0]-prev[0])/this.scale;this.center[1]+=(p[1]-prev[1])/this.scale;
   this.roll(null);this.draw();
  };
  c.onpointerup=e=>{
   ptr.delete(e.pointerId);
   if(dragging<=6&&!ptr.size){
    const a=this.pick(...pos(e));
    if(e.pointerType==='touch'&&a&&a!==this.hover){this.roll(a);return}
    if(a)ui.action(20,a.p.id);else this.roll(null);
   }
  };
  c.onpointercancel=e=>ptr.delete(e.pointerId);
  c.onpointerleave=e=>{if(!ptr.size&&e.pointerType!=='touch')this.roll(null)};
  c.onwheel=e=>{e.preventDefault();this.zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0037),...pos(e))};
  c.ondblclick=e=>{if(!this.pick(...pos(e)))this.zoom(1.8,...pos(e))};
 }
 jump(where){
  const d=frame(),wide=where==='district',local=where==='locate';
  const c=this.canvas;
  this.minScale=Math.min(c.clientWidth/4160,c.clientHeight/5280);
  this.center=local?[d[128],d[129]]:wide?[480,1590]:[-12,32];
  this.scale=local?Math.min(c.clientWidth,c.clientHeight)/(d[90]?762:355):wide?this.minScale:Math.min(c.clientHeight/772,c.clientWidth/826);
  this.hover=null;
  for(const b of $('tabs').children)b.classList.toggle('on',b.dataset.do===where);
  this.draw();
 }
 zoom(f,x=this.W*.5,y=this.H*.5){
  for(const b of $('tabs').children)b.classList.remove('on');
  let s=clamp(this.scale*f,this.minScale,6),t=1/this.scale-1/s;
  this.center[0]+=(x-this.W*.5)*t;this.center[1]-=(y-this.H*.5)*t;
  this.scale=s;this.roll(null);this.draw();
 }
 pick(x,y){
  let best=19*19,a;
  for(const m of this.markers){const q=dist2(m.x-x,m.y-y);if(q<best){a=m;best=q}}
  return a;
 }
 roll(a){
  let pin=$('pin');pin.hidden=!a;this.hover=a;
  this.canvas.style.cursor=a?'pointer':'grab';
  if(!a)return;
  pin.replaceChildren(document.createTextNode(a.p.name));
  const sub=document.createElement('small');sub.textContent=smallDevice?'再点一次前往':a.p.detail||'点击前往';pin.append(sub);
  pin.style.left=clamp(a.x-pin.offsetWidth/2,6,this.W-pin.offsetWidth-6)+'px';
  pin.style.top=(a.y>82?a.y-pin.offsetHeight-17:a.y+16)+'px';
 }
 draw(){
  const [c,W,H]=fit(this.canvas);if(!W||!H)return;
  this.W=W;this.H=H;this.minScale=Math.min(W/4160,H/5280);
  let s=this.scale;
  const X=this.center[0]=clamp(this.center[0],-1430,2538),Y=this.center[1]=clamp(this.center[1],-932,4188);
  const sx=x=>W/2+(x-X)*s,sy=y=>H/2+(Y-y)*s;
  drawBase(c,X,Y,s,W,H);
  const d=frame(),r=s<.26?9.5:s<.65?11:12.6;
  const ranks=[60,79,80,69,85,83,82,63,72,84,87,88,86,32,33,8,0,1,29,31,30,7,13];
  const rank=id=>ranks.includes(id)?ranks.indexOf(id):40+id;
  this.markers=[];
  const sorted=points.slice().sort((a,b)=>rank(a.id)-rank(b.id));
  for(const p of sorted){
   if(s<.35&&p.id<60||s>=.35&&p.id===60)continue;
   const baseX=sx(p.x),baseY=sy(p.y);
   if(baseX<-16||baseX>W+16||baseY<-16||baseY>H+16)continue;
   let x=baseX,y=baseY;
   const blocked=(x,y)=>this.markers.some(a=>dist2(x-a.x,y-a.y)<(r*2+2)**2)||dist2(x-sx(d[128]),y-sy(d[129]))<(r+13)**2;
   let j=0;
   while(blocked(x,y)&&j<16){
    const a=j*.785398+.25,rad=(r*1.8+6)*(j<8?1:1.8);x=baseX+Math.cos(a)*rad;y=baseY+Math.sin(a)*rad;j++;
   }
   if(blocked(x,y))continue;
   if(j){c.strokeStyle='#0e3036a1';c.lineWidth=1;c.beginPath();c.moveTo(baseX,baseY);c.lineTo(x,y);c.stroke()}
   this.markers.push({p,x,y});marker(c,p,x,y,r);
  }
  arrow(c,sx(d[128]),sy(d[129]),d[131],15);
  if(W>380&&H>245){
   c.save();c.translate(W-37,37);c.fillStyle='#0a2028e8';c.beginPath();c.arc(0,0,21,0,2*Math.PI);c.fill();
   c.fillStyle='#86f0d6';c.fill(new Path2D('M0 -14L-8 8L0 4Z'));
   c.fillStyle='#fff';c.fill(new Path2D('M0 -14L8 8L0 4Z'));c.restore();
  }
  const unit=[5,10,20,30,50,100,200,500,1000].filter(v=>v*s<=Math.min(115,W*.29)).at(-1)||5;
  $('barScale').innerHTML='<i style="width:'+unit*s+'px"></i>'+unit+' 米';
  this.roll(null);
 }
}

const glyphs={
 camera:'M3 7H7L9 4H15L17 7H21A1 1 0 0122 8V19A1 1 0 0121 20H3A1 1 0 012 19V8A1 1 0 013 7ZM16 13A4 4 0 118 13A4 4 0 1116 13Z',
 menu:'M4 6H20M4 12H20M4 18H20',close:'M6 6L18 18M18 6L6 18',back:'M15 5L8 12L15 19',
 plus:'M12 4V20M4 12H20',minus:'M4 12H20',
 locate:'M4 12A8 8 0 1120 12A8 8 0 114 12M12 2V6M12 18V22M2 12H6M18 12H22M10 12A2 2 0 1014 12A2 2 0 1010 12',
 map:'M3 6L9 3L15 6L21 3V18L15 21L9 18L3 21ZM9 3V18M15 6V21',
 door:'M4 21H20M6 21V3H18V21M14 13H15',
 school:'M2 9L12 3L22 9L12 15ZM6 12V17Q12 22 18 17V12M22 10V17',
 museum:'M3 9L12 3L21 9H3ZM6 12V18M12 12V18M18 12V18M3 21H21',
 home:'M3 11L12 3L21 11M5 10V21H19V10M10 21V14H14V21',
 note:'M9 16V5L20 3V14M9 9L20 7M9 17A3 3 0 113 17A3 3 0 119 17M20 15A3 3 0 1114 15A3 3 0 1120 15',
 sport:'M10 14L4 20M12 5C22 -2 25 8 16 14C10 18 6 10 12 5ZM11 12L4 19M12 7L16 11',
 track:'M8 6C15 -1 25 8 19 15L16 18C9 25 -1 16 5 9ZM11 9C15 5 19 9 16 12L13 15C9 19 5 15 8 12Z',
 book:'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
 water:'M2 8Q5 5 8 8T14 8T21 8M2 13Q5 10 8 13T14 13T21 13M2 18Q5 15 8 18T14 18T21 18',
 globe:'M3 12A9 9 0 1121 12A9 9 0 113 12M3 12H21M12 3Q5 12 12 21Q19 12 12 3',
 meal:'M5 3V8Q8 15 11 8V3M8 3V21M19 21V3Q14 4 15 13H19',
 lab:'M9 3H15M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 15H16',
 tree:'M12 3L5 12H8L3 18H21L16 12H19ZM12 18V22',
 star:'M12 3L15 9L22 10L16 15L18 21L12 18L6 21L8 15L2 10L9 9Z',
 heart:'M12 21L4 13C-2 6 7 -1 12 7C17 -1 26 6 20 13Z',
 bike:'M8 16A3.5 3.5 0 111 16A3.5 3.5 0 118 16M23 16A3.5 3.5 0 1116 16A3.5 3.5 0 1123 16M4 16L8 8L12 16H4M12 16L17 8H8M6 5H9M14 4H17L20 16',
 park:'M8 21V3H14Q24 9 14 14H8',bridge:'M2 18H22M3 18Q12 -4 21 18M8 11V18M16 11V18',
 dam:'M2 8H22M4 12H20M2 17Q5 15 8 17T14 17T21 17',
 pagoda:'M12 3L3 10H21ZM6 13V20M18 13V20M3 21H21',
 rail:'M5 4Q12 1 19 4V17H5ZM5 11H19M9 17L5 21M15 17L19 21M8 14H9M15 14H16',
 city:'M2 21H22M5 21V9H11V21M11 9V3H19V21M15 7V8M15 12V13M8 13V14',
 road:'M4 21L8 3M20 21L16 3M12 4V7M12 11V14M12 18V21',
 bag:'M5 8H19L20 21H4ZM9 10V6A3 3 0 1115 6V10',
 pin:'M12 22Q2 11 6 6A7 7 0 0118 6Q22 11 12 22M10 9A2 2 0 1014 9A2 2 0 1010 9',
 car:'M3 16V11L6 5H18L21 11V17H3ZM4 11H20M5 17V20M19 17V20M7 14H8M16 14H17',
 sun:'M7 12A5 5 0 1117 12A5 5 0 117 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
 shirt:'M9 3Q12 8 15 3L22 7L19 12L17 11V21H7V11L5 12L2 7Z',
 profile:'M16 7A4 4 0 118 7A4 4 0 1116 7M4 21C4 11 20 11 20 21',
 mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
 sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 5Q25 12 19 19',
 screen:'M8 4H4V8M16 4H20V8M4 16V20H8M16 20H20V16',
 fly:'M4 20L10 12M5 13L3 10L9 8Q13 1 21 3Q22 11 15 15L13 21L10 18M15 8L16 9',
 leave:'M10 4H4V20H10M8 12H21M16 7L21 12L16 17',
 key:'M2 5H22V19H2ZM6 9H7M10 9H11M14 9H15M18 9H18.1M6 13H6.1M10 13H10.1M14 13H14.1M18 13H18.1M8 16H16'
};
