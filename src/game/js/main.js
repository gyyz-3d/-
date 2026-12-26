const campusTour = new CampusTour(/*TOUR_STOPS*/);
function failed(e){
 running=false;sound?.pause(true);
 console.error(e?.stack||e);
 $('loading').hidden=false;$('step').textContent='游戏暂时无法运行　'+(e?.message||e);
 $('progress').hidden=true;$('reload').hidden=false;$('reload').onclick=()=>location.reload();
 document.documentElement.dataset.error=String(e);
}
function setupGL(){
 canvas=$('game');
 gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:true,stencil:false,powerPreference:'high-performance'});
 if(!gl)throw Error('请在支持 WebGL 2 的浏览器中打开，并启用硬件加速');
 if(!window.DecompressionStream||!window.WebAssembly)throw Error('请更新 Safari 或 Chrome 后再试');
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed(Error('显存不足或图形上下文中断，请关闭占用内存的页面后重试'))});
}
function submit(){
 const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
 if(fence)gpuQueue.push(fence);gl.flush();
}
function pending(){
 while(gpuQueue.length){
  const status=gl.clientWaitSync(gpuQueue[0],0,0);
  if(status===gl.TIMEOUT_EXPIRED)break;
  gl.deleteSync(gpuQueue.shift());
 }
 return gpuQueue.length;
}
function fitBudget(delta){
 if(renderer.fixed||ui.panel||delta>420)return;
 if(delta<54){renderer.lag=Math.max(0,(renderer.lag||0)-1);return}
 renderer.lag=(renderer.lag||0)+1;
 if(renderer.lag<25)return;
 renderer.lag=0;
 if(renderer.quality===1&&renderer.resolution<=.85){
  renderer.quality=0;renderer.resolution=1;
  ui.text('已切换至流畅画质，可在时间与天气中调整',3.5);
 }else if(renderer.resolution>.78)renderer.resolution=.78;
 else return;
 renderer.resize(true);
}
async function play(time){
 if(!running)return;
 if(!document.hidden&&!ui.panel&&pending()<2){
  const gap=Math.max(1,time-lastTime);lastTime=time;
  const dt=clamp(gap*.001,.001,.16);
  fitBudget(gap);renderer.resize();ui.simulate(dt);
  w.snapshot(Math.max(1,innerWidth)/Math.max(1,innerHeight),Math.min(.06,dt));
  let d=frame();
  await sectors(d);
  if(!running)return;
  renderer.paint(d);submit();ui.render(d,time);sound.sync(d);
 }
 requestAnimationFrame(run);
}
function run(time){play(time).catch(failed)}
async function boot(){
 setupGL();
 status(.04,'加载校园与街区');await engine();
 status(.15,'准备天气与光照');await yields();let linked=compilePrograms();
 await Promise.all([texturePack(),geography()]);await linked();
 status(.94,'进入校园');await yields();
 renderer=new Landscape();/*SETUP*/
 sound=new Soundscape();makePoints();campusTour.start();
 w.advance(.016,0,0,0,0,0);w.snapshot(Math.max(1,innerWidth)/Math.max(1,innerHeight),.016);
 await sectors(frame());renderer.paint(frame());submit();
 status(.98,'绘制第一帧');
 while(pending()&&!gl.isContextLost())await new Promise(resolve=>setTimeout(resolve,12));
 if(gl.isContextLost())return;
 const error=gl.getError();if(error)throw Error('图形初始化失败 ('+error+')');
 ui=new GameUI();
 if(campusTour.warning)ui.text(campusTour.warning,5);
 ui.render(frame(),performance.now());
 lastTime=performance.now();running=true;
 $('loading').hidden=true;document.documentElement.dataset.ready='yes';
 /*PLAY*/requestAnimationFrame(run);
}
boot().catch(failed);
