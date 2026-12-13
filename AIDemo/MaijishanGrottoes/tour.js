function resize(){
 renderer.setPixelRatio(min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight,false);
 camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<1?66:49;camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize);
sun.position.set(-134,167,152);
const stations=[
 ['全崖',[18,84,270],[1,60,15]],
 ['东崖',eastEye.toArray(),eastLook.toArray()],
 ['大佛',frame(53,44,41).toArray(),frame(53,51,0).toArray()],
 ['七佛阁',frame(40,74,43).toArray(),frame(43,73,0).toArray()],
 ['天桥',frame(-12,75,18).toArray(),frame(-30,64,2).toArray()],
 ['西崖',westEye.toArray(),westLook.toArray()]
];
const shots=[stations[0].slice(1),[[145,124,213],[15,58,9]],[[238,74,163],[15,48,9]],
 stations[1].slice(1),[[186,65,122],[26,45,10]],[[111,58,41],[53,53,10]],
 stations[2].slice(1),stations[3].slice(1),[[21,73,51],[3,70,38]],stations[4].slice(1),
 [[-62,53,61],[-48,45,21]],[[-111,53,107],[-39,48,12]],stations[5].slice(1),
 [[-172,61,163],[-21,52,6]],[[-122,127,185],[-12,66,0]]];
const curves=[0,1].map(i=>new T.CatmullRomCurve3(shots.map(p=>V(...p[i])),true,'catmullrom',.36));
const stops=[0,3,6,7,9,12],N=shots.length;
let progress=0,auto=!matchMedia('(prefers-reduced-motion: reduce)').matches,transition=null,selected=-1;
function fov(t){
 const at=k=>smooth(1-abs(t-k));
 let a=camera.aspect,wide=clamp((1.55-a)/1.1);
 return 47+wide*24-7*smooth(1-min(t,N-t))+(11-23*wide)*at(3)+(-3-17*wide)*at(12)
}
function lens(v){camera.fov=v;camera.updateProjectionMatrix()}
function pose(t){
 let u=((t/N)%1+1)%1,eye=curves[0].getPoint(u),target=curves[1].getPoint(u);
 const narrow=smooth((.98-camera.aspect)/.45);
 eye.lerp(target,-.53*narrow*smooth(min(abs(t-3),abs(t-12))));
 return [eye,target]
}
function fly(t){let [p,q]=pose(t);lens(fov(t));camera.position.copy(p);camera.lookAt(q)}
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
function go(t,on=false,custom=null){
 if(mapOpen)toggleMap(false);
 if(on&&selected>=0&&Math.abs(t-progress)<.0001&&!transition){playing(true);return}
 progress=t;let [end,q]=custom||pose(t),start=camera.position.clone(),dir=camera.getWorldDirection(V());
 let middle=start.clone().lerp(end,.5);middle.y+=min(45,start.distanceTo(end)*.19);
 if(start.x*end.x<0)middle.z=max(85,middle.z);
 // When returning from the back of the peak, clear the crown first.
 let over=start.z<-28||end.z<-28;
 if(start.y<10||end.y<10)middle.y=max(110,middle.y);
 if(over)middle.y=max(290,middle.y);
 transition={endFov:custom?46:fov(t),lens:camera.fov,start,end,middle,q,dir,elapsed:0,duration:over?4.6:clamp(start.distanceTo(end)/42,1.35,3.7)};
 playing(on);select(custom?-1:stops.indexOf(t))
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
 if(mapOpen)return;
 if(e.target.tagName==='BUTTON'&&e.code==='Space')e.target.blur();
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(/^Digit[1-6]$/.test(e.code))go(stops[+e.key-1]);
 if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){manual();keys.add(e.code)}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{keys.clear();fingers.clear()});
function bounds(){
 let p=camera.position;p.y=clamp(p.y,-7,302);if(p.length()>510)p.setLength(510);
 if(abs(p.x)<84&&p.z>-20&&p.y<120){
  let s=p.x/.86;for(let j=0;j<3;j++)s+=(p.x-section(s,p.y).x)*.95;
  if(abs(s)<108)p.z=max(p.z,section(s,p.y).z+1.1)
 }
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
  const tr=transition;tr.elapsed+=dt;let t=smooth(tr.elapsed/tr.duration);lens(mix(tr.lens,tr.endFov,t));
  camera.position.copy(tr.start).lerp(tr.middle,t).lerp(tr.middle.clone().lerp(tr.end,t),t);
  let goal=tr.q.clone().sub(camera.position).normalize();
  camera.lookAt(camera.position.clone().add(tr.dir.clone().lerp(goal,t).normalize()));
  if(t>=1){transition=null;if(selected===4&&enabled)bell()}
 }else if(auto){
  progress=(progress+dt*(1-.68*max(smooth(1-abs(progress-3)*3),smooth(1-abs(progress-12)*3)))/5.3)%N;fly(progress);
  select(stops.reduce((best,v,i)=>progress>=v?i:best,0))
 }else if(keys.size){
  let d=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?44:12),axis=(a,b)=>+keys.has('Key'+a)-keys.has('Key'+b);
  camera.translateZ(d*axis('S','W'));camera.translateX(d*axis('D','A'));camera.position.y+=d*axis('E','Q');bounds()
 }
 let h=Math.round(camera.position.y+10);$('meter').textContent=h+' m';$('mark').style.bottom=clamp(h/160)*100+'%'
}
addEventListener('resize',()=>{if(!transition&&selected>=0)fly(progress)});
const times=[
 ['初雪',0x5282a7,0xffdeba,0xb9cedc,0xffce90,3.55,0xb9d8ff,0x8f99b3,1.28,.00115,[-.415,.127,-1]],
 ['晴昼',0x2c739a,0xd7e7e3,0xb5ced0,0xfff3da,2.45,0xd5ecff,0xffe2c4,1.62,.0021,[.64,.74,-1]],
 ['夕照',0x655882,0xffae72,0xe9a37c,0xffad6a,3.2,0xe9cbed,0xbc7970,1.02,.00345,[.336,.126,-1]],
 ['月夜',0x08172f,0x436480,0x2c4762,0x90b9ff,1.07,0x899fce,0x4c4f74,.64,.0039,[.32,.18,-1]]
];
// Low reflected light on the shaded east face at sunrise.
const bounce=new T.DirectionalLight(0xffdfb4,.84);
bounce.position.set(146,48,114);scene.add(bounce);
let season=0;
const lights=[];
for(let x of [-66,-40,-10,14,43,76,53]){
 let spot=new T.PointLight(0xff812c,0,x===53?57:30,1.6);
 spot.position.copy(frame(x,x===53?48:x===76?53:70,x===53?14:8));scene.add(spot);lights.push(spot)
}
function light(i){
 season=i;bounce.intensity=i===0?.92:0;snowField.visible=i===0;const [name,high,low,fog,key,power,upper,lower,fill,density,s]=times[i],uniforms=skyMat.uniforms;
 uniforms.high.value.set(high);uniforms.low.value.set(low);uniforms.solar.value.set(...s).normalize();uniforms.night.value=+(i===3);
 scene.fog.color.set(fog);scene.fog.density=density;sun.color.set(key);sun.intensity=power;
 hemi.color.set(upper);hemi.groundColor.set(lower);hemi.intensity=fill;
 sun.position.set(...[[-189,177,126],[82,250,121],[188,105,128],[-90,204,155]][i]);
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
 if(mapOpen){drawMap();requestAnimationFrame(render);return}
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
