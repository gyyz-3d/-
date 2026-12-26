class Soundscape{
 constructor(){
  this.mute=false;this.paused=false;this.bank=new Map();this.loops=new Map();this.steps=0;
  this.files=new Set(meta.sounds);this.time=-100;
 }
 unlock(){
  if(this.mute||!window.AudioContext)return;
  try{
   if(!this.context){
    const ctx=this.context=new AudioContext({latencyHint:'interactive'});
    this.master=ctx.createGain();this.master.connect(ctx.destination);this.master.gain.value=.72;
   }
   if(this.context.state==='suspended')this.context.resume().catch(()=>{});
  }catch(_){}
 }
 load(name){
  if(!this.files.has(name))return Promise.resolve(null);
  if(!this.bank.has(name)){
   let a=bytes('s'+name);
   let work=this.context.decodeAudioData(a.buffer).catch(()=>null);
   this.bank.set(name,work);
  }
  return this.bank.get(name);
 }
 async play(s,id){
  if(!this.context||this.paused||this.mute)return;
  if(s==='hello'){
   if('speechSynthesis' in window){
    const voice=window.speechSynthesis.getVoices().find(v=>v.localService&&/^zh[-_]CN/i.test(v.lang));
    if(voice){
     const message=new SpeechSynthesisUtterance(id?['你好呀！','你好，同学！','嗨，你好！','你好！'][(id+3)%4]:'你好！');
     message.lang='zh-CN';message.voice=voice;message.pitch=id?1.12:1;message.volume=.45;
     window.speechSynthesis.speak(message);
    }
   }
   return;
  }
  const key=['land','jump','step'].includes(s)?(id?'stone':'grass')+(this.steps++%4):s;
  const c=this.context,b=await this.load(key);if(!b||this.paused||this.mute)return;
  const src=c.createBufferSource(),v=c.createGain();src.buffer=b;
  v.gain.value=({land:.26,jump:.11,step:.17,mark:.25,door:.28,bell:.27})[s]||.36;
  src.connect(v);v.connect(this.master);src.start();
 }
 pause(p){
  this.paused=p;
  if(!this.context)return;
  this.master.gain.setTargetAtTime(p||this.mute?0:.72,this.context.currentTime,.053);
  if((p||this.mute)&&window.speechSynthesis?.speaking)window.speechSynthesis.cancel();
 }
 loop(name,level,rate=1){
  let pair=this.loops.get(name);const c=this.context;
  if(!pair){
   if(level<.003)return;
   pair={level,rate};this.loops.set(name,pair);
   this.load(name).then(b=>{
    if(!b)return;
    const src=c.createBufferSource(),v=c.createGain();
    src.loop=true;src.buffer=b;src.playbackRate.value=pair.rate;v.gain.value=0;src.connect(v);v.connect(this.master);src.start();
    pair.src=src;pair.v=v;v.gain.setTargetAtTime(pair.level,c.currentTime,.3);
   });return;
  }
  pair.level=level;pair.rate=rate;
  if(!pair.v)return;
  pair.v.gain.setTargetAtTime(level,c.currentTime,.22);
  pair.src.playbackRate.setTargetAtTime(rate,c.currentTime,.13);
 }
 sync(d){
  if(!this.context||this.mute||this.paused||this.context.currentTime-this.time<.09)return;
  this.time=this.context.currentTime;
  const v=Math.abs(d[132]),mode=d[84],inside=d[75]>=0,over=d[90],night=clamp(d[69]-1,0,1),sub=d[96]>.1;
  this.loop('yard',inside||sub?0:over?.036:.14);
  this.loop('hall',inside?.122:0);
  this.loop('engine',mode===5?.24:0,.87+.019*v);
  this.loop('yu7',mode===1?.16:0,.61+Math.min(1.62,.039*v));
  this.loop('tyres',mode===1?Math.min(.24,v*.012):0,clamp(.6+v*.03,.5,1.7));
  this.loop('wind',inside||sub?0:Math.min(.22,v*.0065));
  this.loop('rainfall',d[71]*(inside?.036:.18));
  this.loop('waterfront',mode===4?.19:d[99]?.07:0);
  this.loop('lakeNight',inside?0:night*(over?.15:.046));
  this.loop('turbines',mode===3?d[137]*.23:0,.67+.32*d[137]);
 }
}

// Both maps and travel points use the same coordinates as the walkable world.
const siteGlyphs=['school','door','school','museum','note','sport','track','book','water','track','home','globe','meal','lab','tree','book','school','star','star','star','door','museum','plus','school','school','door','door','door','tree','museum','heart','sport','bike','bike'];
const cityGlyphs=['school','park','bridge','dam','pagoda','pagoda','pagoda','dam','star','note','door','rail','museum','city','road','road','road','door','city','bag','bag','park','museum','museum','book','city','bag','bag','bag','park'];
const points=[];
