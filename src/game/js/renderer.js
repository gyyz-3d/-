function planes(m){
 const p=new Float32Array(24);
 for(let j=0;j<6;j++)for(let k=0;k<4;k++){
  const r=4*k;p[j*4+k]=(j===4?0:m[r+3])+m[r+(j>>1)]*(1-2*(j&1));
 }return p;
}
function sunlight(d,radius,room=false){
 let n=room?32:0,e=n+16,k=48;
 let sx=d[64],sy=d[65],sz=d[66];
 if(room){const a=-d[103]*Math.PI/180,c=Math.cos(a),s=Math.sin(a);[sx,sy]=[c*sx-s*sy,s*sx+c*sy]}
 let len=Math.hypot(sx,sy)||1,ax=-sy/len,ay=sx/len,bx=-sz*ay,by=sz*ax,bz=len;
 const x=d[e]+d[n+28]*radius*.39,y=d[e+1]+d[n+29]*radius*.39,z=d[e+2];
 let l=1/radius,depth=1/(radius*6+120);
 const tx=(ax*x+ay*y)*l,ty=(bx*x+by*y+bz*z)*l;
 return new Float32Array([ax*l,bx*l,-sx*depth,0,ay*l,by*l,-sy*depth,0,0,bz*l,-sz*depth,0,
  -Math.round(tx*1024)/1024,-Math.round(ty*1024)/1024,.55+(sx*x+sy*y+sz*z)*depth,1]);
}
function reflectionMatrix(d){
 const m=d.slice(0,16);
 for(let i=0;i<4;i++){m[12+i]+=2*d[152]*m[8+i];m[8+i]*=-1}
 return m;
}
function target(width,height,kind='scene'){
 const g=gl,fb=g.createFramebuffer(),G=g.TEXTURE_2D,z=kind==='depth',flat=kind==='flat';
 let colour=null,depth=null;
 g.bindFramebuffer(g.FRAMEBUFFER,fb);
 const create=(name,format,attachment,linear)=>{
  const pic=g.createTexture();g.bindTexture(G,pic);
  g.texStorage2D(G,1,format,width,height);
  g.texParameteri(G,g.TEXTURE_MIN_FILTER,linear?g.LINEAR:g.NEAREST);g.texParameteri(G,g.TEXTURE_MAG_FILTER,linear?g.LINEAR:g.NEAREST);
  g.texParameteri(G,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(G,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.framebufferTexture2D(g.FRAMEBUFFER,attachment,G,pic,0);return pic;
 };
 if(!z)colour=create('colour',kind==='float'?g.RGBA16F:g.RGBA8,g.COLOR_ATTACHMENT0,true);
 if(!flat)depth=create('depth',g.DEPTH_COMPONENT24,g.DEPTH_ATTACHMENT,z);
 if(z){
  g.texParameteri(G,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);g.texParameteri(G,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
  g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);
 }
 if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('浏览器不支持画面缓冲 '+kind);
 g.bindFramebuffer(g.FRAMEBUFFER,null);
 return {fb,width,height,colour,depth,free(){g.deleteTexture(colour);g.deleteTexture(depth);g.deleteFramebuffer(fb)}};
}
class Landscape{
 constructor(){
  const g=gl;

  this.float=!!g.getExtension('EXT_color_buffer_float');
  const debug=g.getExtension('WEBGL_debug_renderer_info');
  const gpu=debug?g.getParameter(debug.UNMASKED_RENDERER_WEBGL):'';
  this.software=/swiftshader|llvmpipe|software|virtualbox/i.test(gpu);
  this.settings=this.software||smallDevice?0:1;
  this.quality=this.settings;

  this.resolution=1;
  this.globals=new Float32Array(228);
  this.instances=new Float32Array(instanceSize*16);
  this.ubo=g.createBuffer();g.bindBuffer(g.UNIFORM_BUFFER,this.ubo);g.bufferData(g.UNIFORM_BUFFER,this.globals.byteLength,g.DYNAMIC_DRAW);
  g.bindBufferBase(g.UNIFORM_BUFFER,0,this.ubo);
  this.counts=new Int32Array(8192);this.offsets=new Int32Array(8192);
  this.lastShadow=this.lastMirror=-1e5;this.frameNo=0;
  this.blank=g.createVertexArray();this.stats={};
  g.depthFunc(g.LEQUAL);g.enable(g.DEPTH_TEST);
  this.resize(true);
 }
 resize(force=false){
  const g=gl,q=this.quality,pixelMax=this.software?720000:([1100000,2300000,4860000][q]);
  const scale=Math.min(devicePixelRatio,[1,1.5,2][q],Math.sqrt(pixelMax/(innerWidth*innerHeight)))*this.resolution;
  const width=Math.max(2,Math.round(innerWidth*scale/2)*2),height=Math.max(2,Math.round(innerHeight*scale/2)*2);
  if(!force&&width===canvas.width&&height===canvas.height)return;
  canvas.width=width;canvas.height=height;
  this.width=width;this.height=height;
  for(let key of ['scene','shadow','mirror','bloom','bloom2','rear'])this[key]?.free();
  const s=[1024,2048,3072][q];this.shadow=target(s,s,'depth');
  const ratio=[.3,.42,.56][q];
  this.mirror=target(Math.max(2,Math.round(width*ratio)),Math.max(2,Math.round(height*ratio)));
  this.rear=target(448,206);
  this.scene=target(width,height,this.float&&q>0?'float':'scene');
  this.bloom=target(Math.max(2,width>>2),Math.max(2,height>>2),'flat');
  this.bloom2=target(this.bloom.width,this.bloom.height,'flat');
  this.lastMirror=this.lastShadow=-1e5;
  this.bindAssets();
 }
 tex(unit,pic,type=gl.TEXTURE_2D){
  const g=gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(type,pic);
 }
 bindAssets(){
  const g=gl;
  this.tex(0,tex.atlas,g.TEXTURE_2D_ARRAY);this.tex(1,this.shadow.depth);this.tex(2,tex.night);
  this.tex(3,tex.thread);this.tex(4,tex.schoolprint);this.tex(5,tex.skylight);
  this.tex(6,tex.skylight);this.tex(7,tex.skylight);this.tex(8,tex.atlas,g.TEXTURE_2D_ARRAY);
  this.tex(9,tex.land);this.tex(10,tex.resortPrint);this.tex(11,tex.ripple);
  this.tex(12,tex.map);this.tex(13,tex.surround);this.tex(14,tex.Lights);
 }
 pass(framebuffer=null,clear=true){
  const g=gl;
  g.bindFramebuffer(g.FRAMEBUFFER,framebuffer?.fb||null);
  g.viewport(0,0,framebuffer?.width||this.width,framebuffer?.height||this.height);
  g.depthRange(0,1);g.depthMask(true);g.disable(g.BLEND);
  if(clear){g.clearColor(.39,.51,.65,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)}
  this.shader=null;this.vao=null;
 }
 use(name){
  let program=sheet[name];
  if(this.shader!==program){gl.useProgram(program.p);this.shader=program}
  return program;
 }
 bind(m){
  if(this.vao!==m.vao){gl.bindVertexArray(m.vao);this.vao=m.vao}
  this.item=m;
  return m;
 }
 triangles(start,count,instances=0){
  const m=this.item,g=gl;
  while(count>0){
   const i=Math.floor(start/indexSpan),base=start-i*indexSpan,take=Math.min(indexSpan-base,count);
   if(m.index!==i){g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,m.ebo[i]);m.index=i}
   if(instances>0)g.drawElementsInstanced(g.TRIANGLES,take,g.UNSIGNED_INT,base*4,instances);
   else g.drawElements(g.TRIANGLES,take,g.UNSIGNED_INT,base*4);
   this.draws++;count-=take;start+=take;
  }
 }
 update(){
  gl.bindBuffer(gl.UNIFORM_BUFFER,this.ubo);
  gl.bufferSubData(gl.UNIFORM_BUFFER,0,this.globals);
 }
 uniforms(local=false){
  const d=this.d,u=this.globals;u.fill(0);
  let k=local?32:0;
  u.set(d.subarray(k,k+16));u.set(this.sun,16);
  u.set(d.subarray(16+k,32+k),32);u.set(d.subarray(64,68),48);
  u.set([d[68],this.width,this.height,0],52);
  u.set([0,0,local?d[111]:9.22,Number(this.hasShadow&&local===this.innerShadow)],56);
  u.set([d[69],d[75]<0?d[119]:0,local?d[119]:0,0],60);
  u.set(this.sun,64);
  if(local&&!d[86])u.set(d.subarray(104,112),80);
  if(!local)u.set(d.subarray(140,148),88);
  u.set(this.reflect,96);
  u.set([d[70],d[71],d[72],this.quality],112);
  u.set([d[152],this.reflectOn?d[153]:0,0,1/this.mirror.height],116);
  u.set(d.subarray(92,100),124);
  if(this.zpass)u.set(this.sun);
  if(this.mirrored){
   u.set(this.reflect);u[34]=2*d[152]-u[34];u[38]*=-1;u[42]*=-1;u[46]*=-1;u[118]=1;
  }
  if(this.back){u.set(this.back.vp);u.set(this.back.cam,32)}
  if(!local){
   for(let i=0,j=0;i<this.cars.length&&j<44;i+=32){
    let m=this.cars,x=m[i+12],y=m[i+13];if(dist2(x-u[32],y-u[33])>138*138)continue;
    let a=m[i+27];u.set([x,y,m[i+14],m[i+26]?2:1],132+j);
    u.set([Math.sin(a),Math.cos(a),m[i+2],m[i+6]],180+j);j+=4;
   }
  }
  this.local=local;this.frustum=planes(u);this.cx=u[32];this.cy=u[33];this.cz=u[34];this.update();
 }
 visible(x,y,z,w,h,l){
  const p=this.frustum;
  for(let i=0;i<24;i+=4){
   let a=p[i],b=p[i+1],c=p[i+2];
   if(x*a+y*b+z*c+p[i+3]+Math.abs(a)*w+Math.abs(b)*h+Math.abs(c)*l<0)return false;
  }return true;
 }
 cells(items,range){
  if(!items)return;
  const g=gl,counts=this.counts,starts=this.offsets,dist=range*range;
  let n=0,tris=0,last=-1;
  const detail=this.zpass?65:this.lite?96:[112,223,355][this.quality];
  for(let i=0;i<items.length;i++){
   const b=items[i],x=b[2],y=b[3],z=b[4],w=b[5],h=b[6],l=b[7];
   const dx=Math.max(0,Math.abs(x-this.cx)-w),dy=Math.max(0,Math.abs(y-this.cy)-h),d=dx*dx+dy*dy;
   if(d>dist||(b[8]>0&&d>detail*detail*(b[8]>1?.256:1))||!this.visible(x,y,z,w,h,l))continue;
   const offset=b[0],length=b[1];
   if(offset===last)counts[n-1]+=length;
   else {starts[n]=offset*4;counts[n]=length;n++}
   last=offset+length;tris+=length;
  }
  if(!n)return;
  this.indices+=tris;
  for(let i=0;i<n;i++)this.triangles(starts[i]/4,counts[i]);
 }
 range(m,i){
  const b=m.ranges[i];if(!b||!b[1])return;
  this.triangles(b[0],b[1]);this.indices+=b[1];
 }
 campus(){
  let g=gl,u=this.globals;
  const z=this.zpass,fast=this.lite;
  const range=z?200:fast?280:this.cz>70?1680:850;
  if(Math.abs(this.cx)>440+range||Math.abs(this.cy)>490+range)return;
  const m=this.bind(mesh.campus),gr=m.groups;
  let a=this.use(z?'zplain':'world');

  for(let j=0;j<63;j++){
   let b=gr[j],q=b.box;
   if(this.skip[j]||((z||this.mirrored)&&j===57)||!this.visible(q[0],q[1],q[2],q[3]+.2,q[4]+.2,q[5]+.2))continue;
   g.uniform1f(a.uId,j);
   if(b.cells?.length)this.cells(b.cells,range);
   else if(b.n){this.triangles(b.start,b.n);this.indices+=b.n}
  }
  const packed=this.instances,draws=[],limit=z?135:fast?194:Math.min(975,[288,436,590][this.quality]+Math.max(0,this.cz)*1.7);
  let pos=0;
  const close=z?46:fast?52:[70,116,175][this.quality];
  for(let j=63;j<gr.length;j++){
   const b=gr[j],q=b.box;
   if(!this.visibleGroupCache)this.visibleGroupCache=new Uint16Array(instanceSize);
   let split=0,start=pos;
   for(let idx=b.tr;idx<b.tr+b.count;idx++){
    let k=idx*16,ax=matrices[k+12],ay=matrices[k+13],az=matrices[k+14];
    let dist=dist2(ax-this.cx,ay-this.cy,az-this.cz);if(dist>limit*limit)continue;
    const r=1.35*Math.max(q[3],q[4])+.32,h=(q[5]+.18)*Math.abs(matrices[k+10]);
    if(!this.visible(ax+q[0],ay+q[1],az+q[2]*matrices[k+10],r,r,h+.33))continue;
    if(dist>close*close&&b.far!==b.n){this.visibleGroupCache[split++]=idx;continue}
    for(let a=0;a<16;a++)packed[pos++]=matrices[k+a];
   }
   if(pos>start)draws.push([j,start*4,b.start,b.n,(pos-start)>>4]);
   start=pos;
   for(let l=0;l<split;l++){
    let k=this.visibleGroupCache[l]*16;
    for(let a=0;a<16;a++)packed[pos++]=matrices[k+a];
   }
   if(pos>start&&b.far)draws.push([j,start*4,b.start,b.far,split]);
  }
  if(pos){
   a=this.use(z?'ztree':'grove');
   g.bindBuffer(g.ARRAY_BUFFER,instances);g.bufferSubData(g.ARRAY_BUFFER,0,packed,0,pos);
   for(let i=0;i<4;i++){g.enableVertexAttribArray(i+5);g.vertexAttribDivisor(i+5,1)}
   for(const [id,offset,first,length,n] of draws){
    for(let l=0;l<4;l++)g.vertexAttribPointer(l+5,4,g.FLOAT,false,64,offset+l*16);
    g.uniform1f(a.uId,id);this.triangles(first,length,n);
    this.indices+=length*n;
   }
  }
 }

 city(){
  const z=this.zpass,fast=this.lite;
  this.use(z?'zcity':'city');
  const d=this.d,r=z?205:fast?340:mix([1140,1650,1980][this.quality],4380,clamp((this.cz-42)/270,0,1));
  const place=(name,dist)=>{if(!mesh[name])return;const m=this.bind(mesh[name]);this.cells(m.cells,dist)};
  if(!z){
   this.tex(4,tex.schoolprint);this.tex(10,tex.resortPrint);
   place('ground',r*1.44);
  }
  place('towers',r*1.34);place('arteries',r);place('resort',r*1.38);
  if(!z)this.tex(10,tex.downtownPrint);
  place('downtown',r*1.91);
  place('forest',r*(fast?.53:.84));
  if(!z)this.tex(10,tex.mixcPrint);
  place('mixc',r*1.33);
  if(!z){this.tex(4,tex.avenuePrint);this.tex(10,tex.resortPrint)}
  place('street',Math.min(730,r));if(!z)place('skyline',r);
  if(!z)this.tex(4,tex.schoolprint);
  place('streetDoors',Math.min(r,385));
  this.use(z?'zroom':'room');
  place('podium',z?165:fast?107:this.cz>50?908:234);
 }
 people(){
  const g=gl,d=this.d,z=this.zpass,q=this.quality;
  if(!!(d[75]>=0)!==this.local)return;
  const m=this.bind(mesh.walker),a=this.use(z?'zwalker':'walker'),p=this.poses,b=this.peopleInfo;
  g.uniform1f(a.uId,222);
  let far=this.lite?24:[44,72,105][q];
  for(let j=0;j<d[112];j++){
   let o=j*4,x=b[o],y=b[o+1],h=b[o+2],type=b[o+3];
   const distance=dist2(x-this.cx,y-this.cy,h-this.cz);
   if(type!==0&&(distance>far*far||type===2&&distance>380||!this.visible(x,y,h+.93,.9,.9,1.21)))continue;
   const k=j*256;
   if(type===0&&d[156]){this.globals[63]=d[156];this.update()}
   g.uniformMatrix4fv(a.trs,false,p,k,256);
   this.range(m,0);this.range(m,clamp(Math.round(p[k+249]),1,8));
   this.range(m,9+clamp(Math.round(p[k+243]),0,7));
   if(type===0&&d[122])this.range(m,17);
   if(type===0&&d[156]){this.globals[63]=0;this.update()}
  }
 }
 rides(flame=false){
  const g=gl,d=this.d,z=this.zpass,q=this.quality;
  if(d[75]>=0&&!z)return;
  let a=this.use(flame?'thrust':z?'zride':'ride');
  if(!z){this.tex(12,tex.Orbiter);this.tex(13,tex.hull)}
  const b=this.ridesData,limit=this.lite||z?34:[80,132,192][q];
  if(!flame){
   const m=this.bind(mesh.Bicycle);
   for(let i=0;i<24;i++){
    const k=i*32,x=b[k+12],y=b[k+13],h=b[k+14],r=dist2(x-this.cx,y-this.cy,h-this.cz);
    if(r>limit*limit||!this.visible(x,y,h+.6,1.45,1.45,.87))continue;
    g.uniform4fv(a.vehicle,b,k,32);
    this.range(m,(r<=(z?45:324)||i===d[89])?0:1);
   }
  }
  if(mesh.Orbiter&&(!flame||d[137]>.01)&&!(d[84]===3&&d[74]&&!z&&!this.mirrored)&&this.visible(b[780],b[781],b[782],19,19,9)){
   const m=this.bind(mesh.Orbiter);
   if(flame)g.blendFunc(g.ONE,g.ONE);
   g.uniform4fv(a.vehicle,b,768,32);this.range(m,flame?1:0);
  }
 }
 vehicles(transparent=false){
  const g=gl,d=this.d,q=this.quality,z=this.zpass,lite=this.lite;
  let a=this.use(z?'zcar':transparent?'glass':'car'),s=this.cars;
  if(!z){this.tex(12,tex.map);this.tex(13,tex.surround)}
  const far=z?48:lite?73:[102,170,226][q];
  for(let i=0;i<d[113];i++){
   let k=i*32,x=s[k+12],y=s[k+13],h=s[k+14],dist=dist2(this.cx-x,this.cy-y,this.cz-h);
   if(dist>far*far||!this.visible(x,y,h+.798,2.78,2.78,1.27))continue;
   const selected=i===d[88],first=selected&&d[74];
   let lod=z||lite?3:dist<(first||q>1?55:9)&&!this.software?0:dist<(q===0?45:155)?1:dist<(q===0?354:1245)?2:3;
   if(selected&&!z&&!lite)lod=Math.min(this.software?1:0,lod);
   if(!mesh.cabin&&lod===0)lod=1;
   const m=this.bind(lod===0?mesh.cabin:mesh.YU7);
   let idx=3*Math.max(0,lod-1);g.uniform4fv(a.vehicle,s,k,32);
   if(transparent)this.range(m,idx+2);
   else{
    this.range(m,idx);
    if(!z&&(dist<800||first||lod<2))this.range(m,idx+1);
   }
  }
 }
 room(glass=false){
  if(!mesh[meta.keys[16+this.d[85]]])return;let m=this.bind(mesh[meta.keys[16+this.d[85]]]);this.use(this.zpass?'zroom':'room');
  this.cells(glass?m.glass:m.cells,150);
 }
 overlay(enable){
  const g=gl;g.depthMask(!enable);
  if(enable){g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA)}else g.disable(g.BLEND)
 }
 quad(name){
  const g=gl;this.use(name);g.bindVertexArray(this.blank);this.vao=this.blank;
  g.drawArrays(g.TRIANGLES,0,3);this.draws++;
 }
 shadowPass(){
  const g=gl,d=this.d;this.zpass=true;this.lite=true;
  this.pass(this.shadow);g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1.1,1.5);
  this.uniforms(this.innerShadow);
  if(this.innerShadow)this.room();
  else{this.campus();this.city();this.vehicles();this.rides()}
  this.people();g.disable(g.POLYGON_OFFSET_FILL);
  this.zpass=false;
 }
 scenery(){
  const g=gl,d=this.d,z=d[86],inside=d[75]>=0,local=d[85]>=0;
  this.uniforms(false);
  g.disable(g.DEPTH_TEST);this.quad('sky');g.enable(g.DEPTH_TEST);
  if(z)g.depthRange(.72,1);
  this.campus();this.city();this.vehicles();this.rides();
  if(!inside&&!z)this.people();
  if(this.lite)return;
  if(local){
   if(z)g.depthRange(0,.72);
   this.uniforms(true);this.room();
   if(inside)this.people();
   this.overlay(true);this.room(true);this.overlay(false);
   this.uniforms(false);
   if(z&&!inside)this.people();
  }
  if(!inside){
   this.overlay(true);
   this.use('room');
   for(let name of ['podium','mixc','downtown'])if(mesh[name])this.cells(this.bind(mesh[name]).glass,name==='podium'?194:684);
   this.vehicles(true);
   if(d[84]===3)this.rides(true);
   this.overlay(false);
  }
  g.depthRange(0,1);
 }
 post(){
  const g=gl,d=this.d,v=this.globals;
  g.disable(g.DEPTH_TEST);
  const glow=this.quality>0||d[69]>.42;
  if(glow){
   for(let j=0;j<2;j++){
    this.pass(j?this.bloom2:this.bloom,false);
    this.tex(0,j?this.bloom.colour:this.scene.colour);
    const q=this.use('fxGlow');
    g.uniform1i(q.source,0);
    g.uniform4f(q.params,j?0:1.18/this.bloom.width,j?1.18/this.bloom.height:0,j?0:1,0);
    this.quad('fxGlow');
   }
  }
  this.pass(null,false);this.tex(0,this.scene.colour);this.tex(1,this.bloom2.colour);this.tex(2,this.scene.depth);
  const a=this.use('fxPhoto');
  g.uniform1i(a.source,0);g.uniform1i(a.soft,1);g.uniform1i(a.detail,2);
  const n=d[86]?32:0,m=d.subarray(n,n+16);
  let f=m[2]*m[3]+m[6]*m[7]+m[10]*m[11],b=m[14]-f*m[15],z=d[86]?.72:1;
  g.uniform4f(a.params,1/this.width,1/this.height,1/(z*b),-f/b);
  g.uniform4f(a.flags,this.quality,d[75]>=0?1:0,+glow,0);
  this.quad('fxPhoto');
  g.enable(g.DEPTH_TEST);
 }
 paint(d){
  const g=gl;this.d=d;this.indices=0;this.draws=0;this.frameNo++;
  this.cars=readFloats(2,32*d[113]);this.peopleInfo=readFloats(6,d[112]*4);this.poses=readFloats(1,d[112]*256);this.ridesData=readFloats(3,800);
  this.skip=new Uint8Array(mem(),w.framePtr(4),64);
  this.bindAssets();
  if(d[94]>0){
   this.tex(11,tex.ripple);g.texSubImage2D(g.TEXTURE_2D,0,0,0,96,96,g.RGBA,g.BYTE,new Int8Array(mem(),w.framePtr(5),96*96*4));
  }
  const inner=d[75]>=0&&d[85]>=0;
  const moving=inner!==this.innerShadow||!this.old||dist2(d[16]-this.old[0],d[17]-this.old[1],d[18]-this.old[2])>5||Math.abs(d[67]-this.old[3])>.12||d[85]!==this.old[4];
  this.hasShadow=d[18]<125&&this.quality>0;
  const needs=this.frameNo-this.lastShadow>=(this.quality===2?1:this.quality?2:5);
  this.reflectOn=this.quality>0&&d[153]>0&&!inner;
  this.reflect=reflectionMatrix(d);
  if(moving||needs||!this.sun){
   this.innerShadow=inner;
   this.sun=sunlight(d,inner?24:Math.max([40,58,79][this.quality],d[18]+34),inner);
   if(this.hasShadow)this.shadowPass();
   this.old=[d[16],d[17],d[18],d[67],d[85]];this.lastShadow=this.frameNo;
  }
  if(this.reflectOn){
   this.mirrored=true;this.lite=true;
   this.pass(this.mirror);this.scenery();this.mirrored=false;this.tex(7,this.mirror.colour);
  }
  this.lite=false;
  this.pass(this.scene);this.scenery();this.post();
  this.stats.draws=this.draws;this.stats.triangles=this.indices/3;
 }
}


// Activate audio on a real user gesture, only from the embedded bank.
