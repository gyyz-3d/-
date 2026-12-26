'use strict';
const $=s=>document.getElementById(s);
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), mix=(a,b,x)=>a+x*(b-a);
const utf=new TextDecoder(),mem=()=>w.memory.buffer;
const status=(fraction,label)=>{
 if($('bar'))$('bar').style.width=(100*fraction).toFixed(1)+'%';
 if($('step'))$('step').textContent=label;
 if($('progress'))$('progress').textContent=Math.round(fraction*100)+'%';
};
function bytes(id,keep=false){
 const el=$('bin-'+id);if(!el)throw Error('缺少数据 '+id);
 const text=el.textContent;if(!keep)el.remove();
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
 const ar=new Uint8Array((text.length>>2)*3-Number(text.endsWith('=='))-Number(text.endsWith('=')));
 for(let p=0,j=0;p<text.length;p+=262144){
  const b=atob(text.slice(p,p+262144));for(let i=0;i<b.length;i++)ar[j++]=b.charCodeAt(i);
 }return ar;
}
async function inflate(arr,target){
 const reader=new Blob([arr]).stream().pipeThrough(new DecompressionStream('deflate'));
 if(!target)return new Uint8Array(await new Response(reader).arrayBuffer());
 const chunks=reader.getReader();let i=0;
 for(;;){const {value,done}=await chunks.read();if(done)break;target.set(value,i);i+=value.length}
 if(i!==target.length) throw Error('资源解压不完整 '+i+'/'+target.length);return target;
}
function cstring(i){
 if(!i)return '';
 const b=new Uint8Array(mem(),i,Math.min(2048,mem().byteLength-i)),n=b.indexOf(0);
 return utf.decode(b.subarray(0,n===-1?b.length:n));
}
function description(index){return cstring(w.titleAt(index))}
function readFloats(p,n){return new Float32Array(mem(),w.framePtr(p),n)}
function frame(){return readFloats(0,160)}
let meta,w,renderer,gl,canvas,sound,ui,atlasMap,screenMap;
const sheet={},maps={},mesh={},tex={};
const mapBlob=(data,fmt)=>new Blob([data],{type:'image/'+fmt});
async function picture(id,fmt='webp',keep=false){
 let blob=mapBlob(bytes(id,keep),fmt);
 try{return await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});}
 catch(_){let i=new Image();i.src=URL.createObjectURL(blob);try{await i.decode()}finally{URL.revokeObjectURL(i.src)}return i}
}
async function engine(){
 const imports={wasi_snapshot_preview1:{fd_write:()=>0,fd_seek:()=>0,fd_close:()=>0},browser:{sound:(s,v)=>sound?.play(cstring(s),v)}};
 const start=WebAssembly.instantiate(bytes('engine'),imports);
 meta=JSON.parse(utf.decode(await inflate(bytes('meta'))));
 w=(await start).instance.exports;w._initialize();
 const p=w.reserve(meta.size);
 await inflate(bytes('nav'),new Uint8Array(mem(),p,meta.size));
 w.start(Math.floor(Math.random()*0x100000000));
}
const yields=()=>new Promise(resolve=>setTimeout(resolve,0));
