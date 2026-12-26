const textureUnits={atlas:0,depthPic:1,pools:2,embroidery:3,art:4,air:5,mirror:6,reflected:7,env:8,carsEnv:8,terrain:9,guides:10,ripple:11,map:12,area:13,diff:12,data:13,lights:14};
const compilePrograms=()=>{
 const g=gl,extra=g.getExtension('KHR_parallel_shader_compile'), shaders=new Map();
 function make(source,type){
  let shader=shaders.get(source);if(shader)return shader;
  shader=g.createShader(type);g.shaderSource(shader,source);g.compileShader(shader);shaders.set(source,shader);return shader;
 }
 for(const [name,[v,f]] of Object.entries(meta.shader)){
  const p=g.createProgram(),a=make(v,g.VERTEX_SHADER),b=make(f,g.FRAGMENT_SHADER);
  g.attachShader(p,a);g.attachShader(p,b);g.linkProgram(p);
  sheet[name]={name,p,a,b};
 }
 return async()=>{
  if(extra)while(!g.isContextLost()&&Object.values(sheet).some(x=>!g.getProgramParameter(x.p,extra.COMPLETION_STATUS_KHR)))await new Promise(r=>setTimeout(r,10));
  if(g.isContextLost())throw Error('图形上下文中断');
  for(const o of Object.values(sheet)){
   let p=o.p;if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(o.name+' '+[o.a,o.b].map(x=>g.getShaderInfoLog(x)).join(' ')+g.getProgramInfoLog(p));
   g.useProgram(p);let i=g.getUniformBlockIndex(p,'Globals');if(i!==g.INVALID_INDEX)g.uniformBlockBinding(p,i,0);
   for(let [k,id] of Object.entries(textureUnits)){let t=g.getUniformLocation(p,k);if(t!==null)g.uniform1i(t,id)}
   for(let k of ['uId','trs','vehicle','params','viewport','flags','source','soft','detail','aux','optic','blur','filterInfo'])o[k]=g.getUniformLocation(p,k);
   g.detachShader(p,o.a);g.detachShader(p,o.b);
  }
  for(let shader of shaders.values())g.deleteShader(shader);
  delete meta.shader;
 };
};
const texture2=(name,repeat=false,mip=true)=>{
 const g=gl,t=g.createTexture(),G=g.TEXTURE_2D;tex[name]=t;
 g.bindTexture(G,t);g.texParameteri(G,g.TEXTURE_WRAP_S,repeat?g.REPEAT:g.CLAMP_TO_EDGE);g.texParameteri(G,g.TEXTURE_WRAP_T,repeat?g.REPEAT:g.CLAMP_TO_EDGE);
 g.texParameteri(G,g.TEXTURE_MIN_FILTER,mip?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);g.texParameteri(G,g.TEXTURE_MAG_FILTER,g.LINEAR);
 return t;
};
async function texturePack(){
 const g=gl,G=g.TEXTURE_2D,A=g.TEXTURE_2D_ARRAY;
 const limit=g.getParameter(g.MAX_TEXTURE_SIZE);
 const aniso=g.getExtension('EXT_texture_filter_anisotropic');
 const sharpen=(t,n=4)=>{if(aniso)g.texParameterf(t,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(n,g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))};
 g.pixelStorei(g.UNPACK_ALIGNMENT,1);
 g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);
 g.activeTexture(g.TEXTURE0);g.bindTexture(A,tex.atlas=g.createTexture());
 g.texStorage3D(A,10,g.RGBA8,512,512,14);
 for(let i=0;i<14;i++){
  const image=await picture('tex'+i,i<12?'webp':'png');
  g.texSubImage3D(A,0,0,0,i,512,512,1,g.RGBA,g.UNSIGNED_BYTE,image);
  image.close?.();
 }
 g.generateMipmap(A);sharpen(A,2);
 texture2('ripple',false,false);
 g.texImage2D(G,0,g.RGBA8_SNORM,96,96,0,g.RGBA,g.BYTE,null);
 texture2('night',false,false);
 g.texImage2D(G,0,g.R8,1480,1404,0,g.RED,g.UNSIGNED_BYTE,await inflate(bytes('night')));
 for(let name of ['land','skylight','hull']){
  const image=await picture(name),extra=await inflate(bytes(name+'A'));
  const width=image.width,height=image.height;
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
  const data=ctx.getImageData(0,0,width,height).data;c.width=c.height=1;image.close?.();
  if(extra.length!==width*height)throw Error('贴图尺寸不符 '+name);
  for(let i=0;i<extra.length;i++)data[i*4+3]=extra[i];
  texture2(name,name!=='land');
  if(name==='skylight')g.texParameteri(G,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texImage2D(G,0,g.RGBA8,width,height,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(data.buffer));g.generateMipmap(G);
 }
 for(let name of ['thread','schoolprint','avenuePrint','resortPrint','mixcPrint','downtownPrint','map','surround','Orbiter','Lights']){
  const jpg=name==='Orbiter'||name==='Lights',carto=name==='map'||name==='surround';
  const image=await picture('img'+name,jpg?'jpeg':'png');let source=image;
  if(carto)maps[name]=image;
  const trim=Math.min(limit,carto?1024:name==='mixcPrint'?4096:name==='schoolprint'?2560:2048);
  if(Math.max(image.width,image.height)>trim){
   let k=trim/Math.max(image.width,image.height);source=document.createElement('canvas');
   source.width=Math.round(k*image.width);source.height=Math.round(k*image.height);
   const ctx=source.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,source.width,source.height);
  }
  texture2(name,jpg);
  g.texImage2D(G,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,source);g.generateMipmap(G);if(!carto)sharpen(G);
  if(!carto)image.close?.();
  if(source!==image)source.width=source.height=1;
 }
 g.bindTexture(G,null);
}
const smallDevice=matchMedia('(max-width:850px) and (pointer:coarse)').matches;
// Bound the temporary index storage retained per draw by ANGLE on Metal.
const indexSpan=24576;
const instanceSize=4096;
let matrices,instances;
async function geometry(name){
 const g=gl,m=meta.mesh[name],data=streamAssets[name]||bytes(name);
 let vbo=g.createBuffer(),ebo=[],vao=g.createVertexArray();
 g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,vbo);g.bufferData(g.ARRAY_BUFFER,m.v*32,g.STATIC_DRAW);

 g.vertexAttribPointer(0,3,g.FLOAT,false,32,0);g.vertexAttribIPointer(1,4,g.BYTE,32,12);
 g.vertexAttribPointer(2,2,g.FLOAT,false,32,16);g.vertexAttribIPointer(3,4,g.UNSIGNED_BYTE,32,24);
 g.vertexAttribIPointer(4,4,g.UNSIGNED_BYTE,32,28);
 for(let i=0;i<5;i++)g.enableVertexAttribArray(i);
 g.bindVertexArray(null);
 let read=0,vo=0,io=0;
 for(const [kind,n,size] of m.blocks){
  const v=kind==='v',length=n*(v?32:4);
  const part=data.subarray(read,read+size);read+=size;
  await inflate(part,new Uint8Array(mem(),w.inputPtr(),length));
  const ptr=w.decode(v?1:0,n);
  if(v){
   g.bindBuffer(g.ARRAY_BUFFER,vbo);g.bufferSubData(g.ARRAY_BUFFER,vo,new Uint8Array(mem(),ptr,length));vo+=length;
  }else{
   for(let done=0;done<length;){
    const place=io%(indexSpan*4),amount=Math.min(length-done,indexSpan*4-place);
    if(place===0){
     let buf=g.createBuffer();ebo.push(buf);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,buf);
     g.bufferData(g.ELEMENT_ARRAY_BUFFER,Math.min(m.i*4-io,indexSpan*4),g.STATIC_DRAW);
    }else g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ebo.at(-1));
    g.bufferSubData(g.ELEMENT_ARRAY_BUFFER,place,new Uint8Array(mem(),ptr+done,amount));
    done+=amount;io+=amount;
   }
  }
 }
 if(read!==data.length||vo!==m.v*32||io!==m.i*4)throw Error('场景数据不完整 '+name);
 m.vao=vao;m.vbo=vbo;m.ebo=ebo;m.index=-1;
 mesh[name]=m;
}
async function geography(){
 const g=gl;
 matrices=new Float32Array((await inflate(bytes('grove'))).buffer);
 instances=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,instances);g.bufferData(g.ARRAY_BUFFER,instanceSize*64,g.DYNAMIC_DRAW);
 const streamed=new Set(['cabin','downtown','resort','Orbiter',...meta.keys.slice(16)]);
 for(let k of streamed)streamAssets[k]=bytes(k);
 const primary=meta.keys.filter(key=>!streamed.has(key));
 const total=primary.reduce((n,k)=>n+meta.mesh[k].v*32+meta.mesh[k].i*4,0);
 let sum=0;
 for(let k of primary){
  const i=meta.keys.indexOf(k);
  status(.22+.73*sum/total,i<1?'还原校园建筑':i<=4?'准备人物与载具':i<=8?'布置万象汇与街区':i<=15?'连接观山湖和金融城':'布置教学楼与室内场景');
  await geometry(k);
  sum+=mesh[k].v*32+mesh[k].i*4;
  if(g.isContextLost()||g.getError()===g.OUT_OF_MEMORY)throw Error('图形内存不足，请关闭其他大型页面后重新打开');
 }
}


const streamAssets={},inTransit=new Map();
let queue=Promise.resolve();
function getSector(k){
 if(mesh[k])return Promise.resolve();
 if(!inTransit.has(k)){
  queue=queue.then(()=>geometry(k)).then(()=>{inTransit.delete(k);if(renderer)renderer.lastShadow=-1000});
  inTransit.set(k,queue);
 }
 return inTransit.get(k);
}
async function sectors(d){
 const y=d[17],x=d[16],z=d[18],zone=d[85];
 const need=new Set();
 if(y>300||z>90)need.add('resort');
 if(y>1080||z>120)need.add('downtown');
 if(y>740||d[84]===3||z>100)need.add('Orbiter');
 if(zone>=0)need.add(meta.keys[16+zone]);
 if(!renderer.software&&d[75]<0){
  const cars=readFloats(2,d[113]*32);
  let near=d[88]>=0;
  const range=mesh.cabin?34:renderer.quality===2?19:12;
  for(let i=0;i<d[113]&&!near;i++){
   const k=i*32;
   near=dist2(cars[k+12]-x,cars[k+13]-y,cars[k+14]-z)<range*range;
  }
  if(near)need.add('cabin');
 }
 for(const k of Object.keys(streamAssets)){
  if(need.has(k)||!mesh[k])continue;
  if(k==='resort'&&(y>170||z>50)||k==='downtown'&&(y>900||z>90)||k==='Orbiter'&&(y>605||z>75))continue;
  let m=mesh[k];gl.deleteVertexArray(m.vao);for(let buf of m.ebo)gl.deleteBuffer(buf);gl.deleteBuffer(m.vbo);
  delete m.vao;delete m.vbo;delete m.ebo;delete mesh[k];
 }
 const pending=[...need].filter(k=>!mesh[k]);if(!pending.length)return;
 await Promise.all(pending.map(getSector));
}


// The native mesh uses metres and z-up. Camera z runs from 0 to w before the vertex epilogue.
const ident=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const dist2=(a,b,c=0)=>a*a+b*b+c*c;
