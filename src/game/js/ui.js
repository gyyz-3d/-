function icon(key){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+(glyphs[key]||glyphs.pin)+'"/></svg>'}
const txt=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
const clockAt=n=>[Math.floor(n/60),n%60].map(k=>String(k).padStart(2,'0')).join(':');
const btn=(id,sym,text,cls='')=>'<button class="'+cls+'" data-do="'+id+'">'+(sym?icon(sym):'')+text+'</button>';
const cardUrl={};
function getCard(name){
 if(!cardUrl[name])cardUrl[name]=URL.createObjectURL(mapBlob(bytes('img'+name),'webp'));
 return cardUrl[name];
}
const topics={menu:'漫游贵阳一中',light:'时间与天气',map:'漫游地图',help:'操作指南',rooms:'室内场景',wings:'教学楼首层',cars:'校园车辆',about:'场景与来源'};
const shortcuts={KeyF:1,KeyV:2,KeyG:3,KeyY:4,KeyX:5,KeyU:6,KeyJ:7,KeyC:8,KeyT:9,KeyR:10};
const sheetKeys={KeyM:'map',KeyN:'district',KeyZ:'cars',KeyI:'rooms',KeyL:'wings',Slash:'help'};
const suitLabels=['','短袖校服','运动外套','校服套装'];
const keyTable=[
 ['漫步与视角',['W A S D','前后左右移动'],['拖动鼠标','环顾四周'],['滚轮','拉近或拉远'],['Q E / ↑ ↓','左右转向或俯仰'],['Shift','跑步或加速'],['空格','跳跃、上浮或爬升'],['C','下潜、下降或开关车门'],['V','切换视角']],
 ['互动与出行',['F','靠近载具上车、拦停或下车'],['G','进入建筑、坐下或附近互动'],['Y','跟同学打招呼'],['X','喷气背包起飞或降落'],['J / U','切换人物或校服'],['Z','打开车库'],['R','回中心广场']],
 ['地图与画面',['M / N','打开地图或查看全域'],['I / L','室内场景或教学楼首层'],['T','切换时段'],['B','切换声音'],['P / H','拍照或隐藏界面'],['Esc / ?','菜单或操作指南']]
];
class GameUI{
 constructor(){
  this.panel='';this.stack=[];this.hide=false;this.hold=new Set();this.steer=[0,0];this.msg='';this.ends=0;
  this.started=performance.now();this.intro=true;this.touched=false;
  this.bind();this.mini=new MiniMap();this.atlas=new Atlas();
  $('hud').hidden=false;
  for(let node of document.querySelectorAll('[data-icon]'))node.innerHTML=icon(node.dataset.icon);
  $('touch').hidden=!matchMedia('(pointer:coarse)').matches;
 }
 text(s,seconds=1.85){this.ends=performance.now()+seconds*1000;this.msg=s}
 reset(){this.hold.clear();this.steer=[0,0];this.look=null;$('joystick').firstElementChild.style.transform='';document.querySelectorAll('#mobileKeys button').forEach(x=>x.classList.remove('active'))}
 close(){
  this.reset();this.panel='';this.stack=[];$('shade').hidden=true;
  if(!this.hide)$('hud').hidden=false;
  sound.pause(document.hidden);canvas.focus({preventScroll:true});
  this.intro=false;lastTime=performance.now();
 }
 action(id,value=0){
  this.intro=false;
  if(!w.action(id,value)){this.text('请等上下车动作完成');return}
  if(id===20||id===10)campusTour.selected=id===20?value:0;
  if(this.panel&&id!==14&&id!==15)this.close();
  else if(!this.panel&&id!==14&&id!==15){$('action').hidden=true}
 }
 switchPanel(mode,from=false){
  this.reset();this.intro=false;
  if(!mode){this.close();return}
  if(!from&&this.panel&&this.panel!==mode)this.stack.push(this.panel);
  this.panel=mode;sound.pause(true);$('hud').hidden=true;$('shade').hidden=false;
  $('back').hidden=this.stack.length===0;$('sheet').dataset.mode=mode;
  txt('caption',topics[mode]);const d=frame();
  txt('aside',mode==='menu'?'已暂停':mode==='map'?(matchMedia('(pointer:coarse)').matches?'再点一次图标前往':'点击图标前往'):(mode==='about'?'v4.2':''));
  $('world').hidden=mode!=='map';
  $('mapTour').hidden=mode!=='map'||!campusTour.web;
  const el=$('body');el.scrollTop=0;el.innerHTML='';
  if(mode==='menu'){
   const actions=[['map','map','地图'],['light','sun','时间与天气'],['rooms','home','室内场景'],['wings','school','教学楼首层'],['cars','car','校园车辆'],['person','profile','切换人物'],['suit','shirt','更换校服']];
   if(d[75]>=0)actions.push(['leave','leave','返回室外']);
   else if([1,2,3].includes(d[84]))actions.push(['vehicle','leave',d[84]===3?'着陆离舱':'停车下车']);
   else actions.push(['flight','fly',d[122]?'降落':'喷气背包']);
   actions.push(['sound',sound.mute?'mute':'sound',sound.mute?'开启声音':'关闭声音'],['help','key','操作指南']);
   if(campusTour.web)actions.push(['tour','pin',campusTour.label]);
   el.innerHTML='<div class="grid">'+actions.map(t=>btn(...t)).join('')+'</div>'+btn('close','','继续漫游','wide')+'<div class="subline">'+btn('screen','screen',document.fullscreenElement?'退出全屏':'全屏')+btn('about','','场景与来源')+btn('reset','','回中心广场')+'</div>';
  }else if(mode==='tour'){
   campusTour.show(el,d);
   el.insertAdjacentHTML('beforeend',btn('close','',campusTour.en?'Continue exploring':'继续漫游','wide'));
  }else if(mode==='map'){
   this.atlas.jump(d[90]?'locate':'campus');
  }else if(mode==='light'){
   let quality=['流畅','均衡','精细'],weather=['晴朗','雨后','下雨','多云'];
   const row=(id,arr,k)=>'<div class="row">'+arr.map((s,i)=>btn(id+i,'',s,k===i?'on':'')).join('')+'</div>';
   el.innerHTML='<div class="line">时间<span id="read">'+clockAt(d[135])+'</span></div><input type="range" aria-label="时间" min="0" max="1439" step="1" value="'+d[135]+'" id="hour"><div class="line">天气</div>'+row('weather',weather,d[73])+'<div class="line">画质</div>'+row('quality',quality,renderer.quality)+'<p>流畅模式会缩短小物件的显示距离，关闭实时阴影与平面倒影。均衡和精细模式适合取景。</p>'+btn('close','','回到场景','wide');
   $('hour').oninput=e=>{const t=+e.target.value;txt('read',clockAt(t));this.action(14,t)};
  }else if(mode==='help'){
   el.innerHTML=keyTable.map(([a,...entries])=>'<h3>'+a+'</h3>'+entries.map(([l,r])=>'<div class="key"><kbd>'+l+'</kbd><span>'+r+'</span></div>').join('')).join('')+
   '<p>在湖里按住 C 下潜，按住空格上浮。骑车时空格刹车。自行车停在南明门两侧的雨棚，飞行器停在民族大联欢广场。触屏可用摇杆移动，拖动画面转向。</p>'+btn('close','','继续漫游','wide');
  }else if(mode==='about'){
   el.innerHTML='<h3>漫游贵阳一中 · 网页版</h3><p>场景为艺术化重建。地图与游戏仅供漫游体验。</p><pre id="license"></pre>';txt('license',$('credit').textContent);
  }else{
   let cards='';const car=mode==='cars',room=mode==='rooms';
   for(let i=0;i<(car?3:9);i++){
    const picture=car?'car'+w.paintIndex(i):(room?'card':'cardwing')+i;
    const [title,sub]=car?['小米 YU7 · '+cstring(w.paintName(i)),['西教学楼','中教学楼','东教学楼'][i]+'　上车驾驶']:room?meta.rooms[i]:[['德忠楼','其毅楼','森璕楼'][Math.floor(i/3)],['北楼架空层','中楼自习室','南楼实验室'][i%3]];
    cards+='<button data-do="slot'+i+'"><img alt="" src="'+getCard(picture)+'"><strong>'+title+'</strong><span>'+sub+'</span></button>';
   }
   el.innerHTML='<div class="cards">'+cards+'</div>'+ (car?'<p>点击车辆即可上车。靠近路边的车按 F 也可以乘坐。</p>':'');
  }
 }
 back(){
  if(!this.panel)this.switchPanel('menu');
  else this.switchPanel(this.stack.pop()||'',true);
 }
 photo(){
  if(this.shot)return;
  this.shot=true;
  const a=document.createElement('a'),id=new Date().toISOString().replace(/[T:]/g,'-').slice(0,19);
  a.download='漫游贵阳一中_'+description(0)+'_'+id+'.png';
  canvas.toBlob(blob=>{
   this.shot=false;
   if(!blob){this.text('照片暂时无法保存');return}
   const url=URL.createObjectURL(blob);a.href=url;document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),15000);this.text('已拍摄  ·  '+description(0));
  },'image/png');
 }
 choose(v){
  if(v==='close')return this.close();
  if(v==='back')return this.back();
  if(topics[v])return this.switchPanel(v);
  if(v.startsWith('slot'))return this.action(({rooms:21,wings:22,cars:23})[this.panel],+v.slice(4));
  if(v.startsWith('quality')||v.startsWith('weather')){
   let k=+v.at(-1);
   if(v.startsWith('quality')){renderer.fixed=true;renderer.quality=k;renderer.resolution=1;renderer.resize(true)}
   else this.action(15,k);
   [...$('body').querySelector('button[data-do="'+v+'"]').parentNode.children].forEach((b,i)=>b.classList.toggle('on',i===k));
   return;
  }
  if(['campus','district','locate'].includes(v))return this.atlas.jump(v);
  if(v==='zoomIn'||v==='zoomOut')return this.atlas.zoom(v==='zoomIn'?1.5:1/1.5);
  if(v==='sound'){
   sound.mute=!sound.mute;w.action(12,+sound.mute);sound.pause(!!this.panel);
   if(!sound.mute)sound.unlock();
   if(this.panel==='menu')this.switchPanel('menu',true);else this.text(sound.mute?'声音已关闭':'声音已开启');
   return;
  }
  if(v==='screen'){
   try{const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
    task.catch(()=>this.text('请使用浏览器全屏按钮'));}catch(_){this.text('请使用浏览器全屏按钮')}
   return this.close();
  }
  if(v==='photo')return this.photo();
  if(v==='prompt')return this.action(this.contextAction||3);
  if(v==='hide'){this.hide=!this.hide;$('hud').hidden=this.hide;return}
  const id={suit:6,person:7,view:2,flight:5,leave:11,reset:10,vehicle:1}[v];
  if(id)this.action(id);
 }
 bind(){
  const unlock=()=>{sound.unlock();this.touched=true};
  document.addEventListener('pointerdown',unlock,true);
  document.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(b&&b.dataset.do){b.blur();this.choose(b.dataset.do)}
   else if(e.target===$('shade'))this.close();
  });
  $('action').dataset.do='prompt';
  const moveKeys=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','Space','KeyC'];
  window.addEventListener('keydown',e=>{
   const c=e.code;if(e.ctrlKey||e.metaKey||e.altKey)return;
   if(!e.repeat)unlock();
   if(c==='Escape'){
    e.preventDefault();if(!e.repeat)this.back();return
   }
   if(sheetKeys[c]){
    e.preventDefault();if(e.repeat)return;
    let mode=sheetKeys[c];if(mode==='district'){if(this.panel!=='map')this.switchPanel('map');this.atlas.jump('district')}
    else if(this.panel===mode)this.close();else this.switchPanel(mode);
    return;
   }
   if(this.panel){
    if(this.panel==='menu'&&(c==='Enter'||c==='Space')&&document.activeElement?.tagName!=='BUTTON'){this.close();e.preventDefault()}
    if(['rooms','wings','cars'].includes(this.panel)&&/^Digit[1-9]$/.test(c)&&!e.repeat&&!(this.panel==='cars'&&+c.slice(-1)>3))this.choose('slot'+(+c.slice(-1)-1));
    if(this.panel==='map'&&['Minus','Equal'].includes(c))this.atlas.zoom(c==='Minus'?.82:1.22);
    return;
   }
   this.intro=false;
   if(moveKeys.includes(c)){e.preventDefault();this.hold.add(c)}
   if(e.repeat)return;
   if(shortcuts[c]){e.preventDefault();this.action(shortcuts[c])}
   if(c==='KeyB')this.choose('sound');
   if(c==='KeyP')this.photo();
   if(c==='KeyH')this.choose('hide');
  });
  window.addEventListener('keyup',e=>this.hold.delete(e.code));
  window.addEventListener('blur',()=>{this.reset();sound.pause(true)});
  window.addEventListener('focus',()=>{lastTime=performance.now();sound.pause(!!this.panel)});
  document.addEventListener('visibilitychange',()=>{this.reset();sound.pause(document.hidden||!!this.panel);lastTime=performance.now()});
  window.addEventListener('resize',()=>{if(this.panel==='map')this.atlas.draw()});
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{canvas.focus();this.intro=false;canvas.setPointerCapture(e.pointerId);this.look=[e.pointerId,e.clientX,e.clientY]};
  canvas.onpointermove=e=>{
   if(!this.look||this.look[0]!==e.pointerId||this.panel)return;
   const speed=clamp(3.21/innerWidth,.0019,.006);
   w.view((e.clientX-this.look[1])*speed,(e.clientY-this.look[2])*speed,0);
   this.look=[e.pointerId,e.clientX,e.clientY];
  };
  canvas.onlostpointercapture=()=>this.look=null;
  canvas.onwheel=e=>{e.preventDefault();w.view(0,0,clamp(e.deltaY*.011,-1.7,1.7))};
  let stick=$('joystick'),move=e=>{
   if(!stick.hasPointerCapture(e.pointerId))return;
   const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
   const k=1/Math.max(r.width*.36,Math.hypot(x,y));
   this.steer=[x*k,-y*k];stick.firstElementChild.style.transform='translate('+(x*k*33)+'px,'+(y*k*33)+'px)';
  };
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);move(e)};
  stick.onpointermove=move;stick.onlostpointercapture=()=>{this.steer=[0,0];stick.firstElementChild.style.transform=''};
  for(let node of document.querySelectorAll('[data-hold]')){
   node.onpointerdown=e=>{node.setPointerCapture(e.pointerId);this.hold.add(node.dataset.hold);node.classList.add('active');if(node.id==='touchDown')this.action(8)};
   node.onlostpointercapture=()=>{this.hold.delete(node.dataset.hold);node.classList.remove('active')};
  }
 }
 simulate(dt){
  const held=c=>+this.hold.has(c);
  let forward=held('KeyW')-held('KeyS')+this.steer[1],side=held('KeyD')-held('KeyA')+this.steer[0];
  const turn=held('KeyE')+held('ArrowRight')-held('KeyQ')-held('ArrowLeft'),tilt=held('ArrowDown')-held('ArrowUp');
  const mask=(held('ShiftLeft')||held('ShiftRight'))+2*held('Space')+4*held('KeyC');
  const len=Math.max(1,Math.hypot(side,forward));forward/=len;side/=len;
  const n=Math.ceil(dt/.08);
  for(let i=0;i<n;i++)w.advance(dt/n,forward,side,turn,tilt,mask);
 }
 render(d,time){
  if(this.hide||this.panel)return;
  txt('region',description(1));txt('place',description(0));txt('watch',clockAt(d[135]));
  txt('period',description(3));txt('weather',description(2));
  const note=time<this.ends?this.msg:description(4),reply=description(6);
  $('toast').hidden=!note;txt('toast',note);
  $('chat').hidden=!reply;txt('chat',reply);
  const mode=d[84],alt=mode===3||mode===5,speed=Math.abs(d[132]);
  let msg=description(5),key=d[120]?'F':'G';
  if(mode===3)msg=d[134]?'取消降落':'着陆离舱';
  if(mode===1)msg='停车下车';if(mode===2)msg='停放自行车';
  if(mode===5){msg=d[134]?'取消降落':'降落';key='X'}
  if(mode===4){msg='上浮　/　潜水';key='空格 · C'}
  this.contextAction=key==='F'?1:key==='X'?5:3;
  const a=$('action');a.hidden=!msg||mode===4;
  if(msg&&this.lastHint!==key+msg){
   this.lastHint=key+msg;
   const k=document.createElement('kbd');k.textContent=key;
   a.replaceChildren(k,document.createTextNode(msg));
  }
  $('intro').hidden=!this.intro||time-this.started>9200||!!msg;
  if(!$('touch').hidden){
   txt('touchUp',alt||mode===4?'升':mode===1||mode===2?'刹车':'跳');txt('touchDown',mode===4?'潜':alt?'降':'门');
   $('touchDown').hidden=!alt&&mode!==4&&mode!==1;
  }
  const dial=$('dial');dial.hidden=mode<1||mode>5;
  if(!dial.hidden){
   let state=mode===4?(d[96]>0?'水下':'水面'):alt?(d[134]?'降落中':speed<.55?'悬停':'飞行中'):d[132]<-.2?'倒车':speed>.32?'行驶中':'静止';
   let label=mode===4?d[126].toFixed(1)+' <i>米</i>':alt?Math.round(d[133])+' <i>m</i>　'+Math.round(speed)+' <i>m/s</i>':Math.round(speed*3.6)+' <i>km/h</i>';
   const h='<small><b>'+description(1)+'</b>'+state+'</small><div>'+label+'</div>';
   if(this.prevDial!==h){this.prevDial=h;dial.innerHTML=h}
  }
  this.mini.render(d,time);
 }
}

let lastTime=0,gpuQueue=[],running=false;
