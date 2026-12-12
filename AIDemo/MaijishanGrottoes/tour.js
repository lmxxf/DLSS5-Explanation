function resize(){
 renderer.setPixelRatio(min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight,false);
 camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<1?66:49;camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize);
sun.position.set(-134,167,152);
const stations=[
 ['云起',[-113,79,182],[0,61,0]],
 ['飞栈',[-47,51,44],[-19,41,30]],
 ['大佛',[21,43,75],[7,54,31]],
 ['散花',[42,91,46],[6,89,33]],
 ['听钟',frame(12.5,87.26,3.06).toArray(),frame(9.98,87.56,7.98).toArray()],
 ['峰顶',[121,159,133],[0,78,0]]
];
// The closed path uses separately interpolated eye and gaze points.
const shots=[
 stations[0].slice(1),[[-120,46,139],[-6,55,11]],[[-84,30,78],[-26,42,27]],
 stations[1].slice(1),[[-29,61,47],[-10,55,31]],[[-9,40,61],[7,49,30]],
 stations[2].slice(1),[[40,61,67],[8,62,33]],[[60,79,47],[26,70,24]],
 stations[3].slice(1),[[18,87.3,42],[4,88,35]],stations[4].slice(1),[[7,87.3,42],[-8,87,42]],[[-24,103,72],[5,88,25]],
 [[45,137,96],[7,82,14]],stations[5].slice(1),[[174,131,51],[0,74,0]],
 [[206,88,-72],[0,65,-22]],[[90,102,-222],[0,66,-22]],[[-118,140,-202],[0,80,-10]],
 [[-202,110,-21],[0,64,0]],[[-168,93,108],[0,62,0]]
];
const curves=[0,1].map(i=>new T.CatmullRomCurve3(shots.map(p=>V(...p[i])),true,'catmullrom',.41));
const stops=[0,3,6,9,11,15],N=shots.length;
let progress=0,auto=!matchMedia('(prefers-reduced-motion: reduce)').matches,transition=null,selected=-1;
function pose(t){
 let u=((t/N)%1+1)%1,eye=curves[0].getPoint(u),target=curves[1].getPoint(u);
 if(camera.aspect<1){
  const wide=max(0,1-min(t,N-t)),summit=max(0,1-abs(t-15));
  eye.lerp(target,-.19-.35*max(wide,summit))
 }
 return [eye,target]
}
function fly(t){
 const [p,q]=pose(t);camera.position.copy(p);camera.lookAt(q)
}
const icon=path=>'<svg viewBox="0 0 24 24">'+path+'</svg>';
function playing(on){
 auto=on;$('play').innerHTML=icon(auto?'<path d="M9 5v14M15 5v14" stroke-width="3"/>':'<path d="M7 4l12 8-12 8z" fill="currentColor"/>');
 $('play').title=auto?'暂停巡游':'继续巡游';
 $('hint').textContent=innerWidth<760?'单指环视 · 双指缩放 · 点选景位': '拖动环视　/　滚轮推拉　/　W A S D 漫游　/　Q E 升降　/　空格 '+(auto?'暂停':'巡游')
}
function select(i){
 if(i===selected)return;selected=i;
 document.querySelectorAll('#route .stop').forEach((e,j)=>e.classList.toggle('active',j===i))
}
function go(t,on=false){
 if(on&&selected>=0&&Math.abs(t-progress)<.0001&&!transition){playing(true);return}
 progress=t;let [end,q]=pose(t),start=camera.position.clone(),dir=camera.getWorldDirection(V());
 let middle=start.clone().lerp(end,.5);middle.y+=min(45,start.distanceTo(end)*.19);
 // When returning from the back of the peak, clear the crown first.
 let over=start.z<-28||end.z<-28;
 if(over)middle.y=max(290,middle.y);
 transition={start,end,middle,q,dir,elapsed:0,duration:over?4.6:clamp(start.distanceTo(end)/42,1.35,3.7)};
 playing(on);select(stops.indexOf(t))
}
stations.forEach(([name],i)=>{
 let b=document.createElement('button');b.className='stop';b.innerHTML='<small>0'+(i+1)+'</small>'+name;
 b.onclick=()=>{go(stops[i]);if(i===4)strike=elapsed};$('route').appendChild(b)
});
function toggle(){if(auto){if(transition)select(-1);transition=null;playing(false)}else go(progress,true)}
$('play').onclick=toggle;
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
function manual(){if(auto||transition){transition=null;playing(false)}select(-1)}
const keys=new Set(),fingers=new Map();
addEventListener('keydown',e=>{
 if(e.target.tagName==='BUTTON'&&e.code==='Space')e.target.blur();
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(/^Digit[1-6]$/.test(e.code))go(stops[+e.key-1]);
 if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){manual();keys.add(e.code)}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{keys.clear();fingers.clear()});
function bounds(){
 const p=camera.position;p.y=clamp(p.y,2,310);
 let radial=Math.hypot(p.x/76,(p.z+22)/57),limit=sqrt(1-clamp((p.y-94)/41)**2);
 if(p.y<136&&radial<limit+.056){
  let a=Math.atan2(p.x/76,(p.z+22)/57);p.x=76*(limit+.056)*sin(a);p.z=57*(limit+.056)*cos(a)-22
 }
 if(p.length()>510)p.setLength(510)
}
function push(d){camera.translateZ(-d);bounds()}
const view=$('view');
view.onwheel=e=>{e.preventDefault();manual();push(-clamp(e.deltaY,-150,150)*.0012*clamp(camera.position.length()-50,12,92))};
view.onpointerdown=e=>{manual();view.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY])};
view.onlostpointercapture=view.onpointercancel=view.onpointerup=e=>fingers.delete(e.pointerId);
view.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return;
 const [x,y]=fingers.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y;
 if(fingers.size===1){
  camera.rotation.reorder('YXZ');camera.rotation.y-=dx*.004;
  camera.rotation.x=clamp(camera.rotation.x-dy*.004,-1.48,1.48)
 }else{
  let [a,b]=[...fingers.entries()].find(([id])=>id!==e.pointerId)[1];
  push((Math.hypot(x+dx-a,y+dy-b)-Math.hypot(x-a,y-b))*.13)
 }
 fingers.set(e.pointerId,[x+dx,y+dy])
};
function move(dt){
 if(transition){
  const tr=transition;tr.elapsed+=dt;let t=smooth(tr.elapsed/tr.duration);
  camera.position.copy(tr.start).lerp(tr.middle,t).lerp(tr.middle.clone().lerp(tr.end,t),t);
  let goal=tr.q.clone().sub(camera.position).normalize();
  camera.lookAt(camera.position.clone().add(tr.dir.clone().lerp(goal,t).normalize()));
  if(t>=1){transition=null;if(selected===4&&enabled)bell()}
 }else if(auto){
  progress=(progress+dt*(1+1.7*smooth((progress-15)/2)*smooth((N-progress)/2))/5.6)%N;fly(progress);
  select(stops.reduce((best,v,i)=>progress>=v?i:best,0))
 }else if(keys.size){
  let d=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?44:12),axis=(a,b)=>+keys.has('Key'+a)-keys.has('Key'+b);
  camera.translateZ(d*axis('S','W'));camera.translateX(d*axis('D','A'));camera.position.y+=d*axis('E','Q');bounds()
 }
 let h=Math.round(camera.position.y);$('meter').textContent=h+' m';$('mark').style.bottom=clamp(h/160)*100+'%'
}
const times=[
 ['晨曦',0x528aa4,0xffdfa9,0xe1d2b6,0xffddae,2.65,0xfff4e0,0xc59d87,1.38,.00265,[.146,.147,-1]],
 ['晴昼',0x2c739a,0xd7e7e3,0xb5ced0,0xfff3da,2.45,0xd5ecff,0xffe2c4,1.62,.0021,[.64,.74,-1]],
 ['夕照',0x655882,0xffae72,0xe9a37c,0xffad6a,3.2,0xe9cbed,0xbc7970,1.02,.00345,[-.15,.125,-1]],
 ['月夜',0x08172f,0x436480,0x2c4762,0x90b9ff,1.07,0x899fce,0x4c4f74,.64,.0039,[.04,.21,-1]]
];
let season=0;
const lights=[];
for(let x of [-47,-20,0,19,38,54,7]){
 let spot=new T.PointLight(0xff812c,0,x===7?57:30,1.6);
 spot.position.copy(frame(x,x===7?42:x===54?64:87,x===7?14:8));scene.add(spot);lights.push(spot)
}
function light(i){
 season=i;const [name,high,low,fog,key,power,upper,lower,fill,density,s]=times[i],uniforms=skyMat.uniforms;
 uniforms.high.value.set(high);uniforms.low.value.set(low);uniforms.solar.value.set(...s).normalize();uniforms.night.value=+(i===3);
 scene.fog.color.set(fog);scene.fog.density=density;sun.color.set(key);sun.intensity=power;
 hemi.color.set(upper);hemi.groundColor.set(lower);hemi.intensity=fill;
 sun.position.set(...[[-134,167,152],[82,250,121],[188,105,128],[-90,204,155]][i]);
 renderer.shadowMap.needsUpdate=true;
 lights.forEach((l,j)=>{l.visible=i>=2;l.intensity=(j===6?116:34)*[0,0,.28,1][i]});
 $('light').innerHTML=icon(i===3?'<path d="M20 14a9 9 0 0 1-10-11 9 9 0 1 0 10 11Z"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>')+name
}
$('light').onclick=()=>light((season+1)%4);
let audio,master,wind,pan,resonance,enabled=false,nextBell=0,strike=-10;
function bell(){
 strike=elapsed;const start=audio.currentTime;
 for(let [f,g,d] of [[146,.115,5],[291,.055,3.2],[367,.021,2.5],[435,.031,1.8],[626,.019,1.4],[836,.008,.74],[147.1,.05,4.2]]){
  let osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=f;
  gain.gain.setValueAtTime(.00001,start);gain.gain.exponentialRampToValueAtTime(g,start+.023);gain.gain.exponentialRampToValueAtTime(.00001,start+d*2.3);
  osc.connect(gain).connect(resonance);osc.start(start);osc.stop(start+d*2.4)
 }
 nextBell=start+21+rand()*9
}
function soundIcon(){
 $('sound').innerHTML=icon('<path d="M3 9h4l5-4v14l-5-4H3z"/>'+(enabled?'<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>':'<path d="M16 10l5 5m0-5-5 5"/>'))+'<span class="label">'+(enabled?'山音开':'山音关')+'</span>'
}
$('sound').onclick=async()=>{
 if(!audio){
  audio=new AudioContext();master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
  pan=audio.createStereoPanner();resonance=audio.createGain();resonance.connect(pan).connect(master);
  let buf=audio.createBuffer(2,audio.sampleRate*7,audio.sampleRate);
  for(let k=0;k<2;k++){let a=buf.getChannelData(k);for(let j=0;j<a.length;j++)a[j]=rand()-.5}
  let src=audio.createBufferSource();src.buffer=buf;src.loop=true;
  wind=audio.createBiquadFilter();wind.type='lowpass';wind.Q.value=-3;src.connect(wind).connect(master);src.start()
 }
 await audio.resume();enabled=!enabled;master.gain.setTargetAtTime(enabled?.62:0,audio.currentTime,.25);if(enabled)bell();soundIcon()
};
let elapsed=0,last=performance.now();
function render(now){
 let dt=min(.09,(now-last)/1000);last=now;elapsed+=dt;
 move(dt);animateWorld(elapsed);
 let decay=elapsed-strike;
 bronze.rotation.z=.008*sin(elapsed*1.49)+.135*sin(decay*2.34)*Math.exp(-.48*decay);
 if(enabled){
  let rel=camera.worldToLocal(bellAnchor.clone()),distance=rel.length();
  pan.pan.setTargetAtTime(clamp(rel.x/max(1,distance),-.95,.95),audio.currentTime,.09);
  resonance.gain.setTargetAtTime(1.3/(1+distance*.006),audio.currentTime,.1);
  wind.frequency.value=160+camera.position.y*1.4+80*sin(elapsed*.59);if(audio.currentTime>=nextBell)bell()}
 renderer.render(scene,camera);requestAnimationFrame(render)
}
fly(0);playing(auto);select(0);light(0);soundIcon();requestAnimationFrame(render);
