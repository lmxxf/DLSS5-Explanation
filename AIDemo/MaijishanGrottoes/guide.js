// Orthographic elevation of the same meshes. No photographed map is used at runtime.
const elevation=new T.Scene(),ortho=new T.OrthographicCamera(-130,130,90,-10,.1,490);
let mapOpen=false,mapReady=false,mapDirty=true;
const pins=[
 [-98,12,'西崖出口',5],[-65,29,'98 · 西崖大佛',5],[-39,60,'133 · 万佛洞',4],
 [-17,78,'天桥',4],[14,80,'5 · 牛儿堂',3],[44,85,'4 · 散花楼',3],
 [77,68,'3 · 千佛廊',3],[53,39,'13 · 东崖大佛',2],[82,46,'9 · 中七佛阁',2],
 [101,27,'29 · 下七佛阁',1],[50,24,'中区入口',1],[119,64,'1 · 卧佛洞',1]
];
// Local stand-off and eye height for each callout, in developed cliff coordinates.
const closeups=[
 [-99,17,37],[-64,40,29],[-46,49,32],[-20,69,26],[14.4,73,22],[44,73.5,39],
 [76,60,34],[54,50,33],[76,53,34],[84,35,32],[51,30,42],[123,58,26]
];
function focusPin(j){
 const [s,h,r]=closeups[j],aim=frame(s,h,0),dist=r*(camera.aspect<.95?1.48:1);
 const eye=frame(s,h,dist);eye.y+=j===7?-4:2;
 toggleMap(false);go(stops[pins[j][3]],false,[eye,aim]);
}
function prepareMap(){
 const main=scene,saved=seed;
 try{
  unfolded=true;scene=elevation;buildFace()
 }finally{scene=main;unfolded=false;seed=saved}
 elevation.background=C(0x1a2424);
 const side=new T.DirectionalLight(0xffe4bd,2.4);side.position.set(-45,98,65);
 elevation.add(side,new T.HemisphereLight(0xfff3da,0xd7b699,1.55));
 const paths=new T.LineBasicMaterial({color:0xf4c376,transparent:true,opacity:.85});
 for(let line of routes){
  const pts=[];
  for(let k=0;k<line.length;k+=2)pts.push(V(sx(line[k]),sy(line[k+1]),7));
  elevation.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),paths))
 }
 ortho.position.set(12,48,210);
 for(let [j,[x,y,name]] of pins.entries()){
  const b=document.createElement('button');b.textContent=name;
  b.onclick=()=>focusPin(j);$('pins').appendChild(b)
 }
 mapReady=true
}
function drawMap(){
 if(!mapDirty)return;
 if(!mapReady)prepareMap();
 const a=innerWidth/innerHeight,w=max(269,128*a),h=w/a;
 Object.assign(ortho,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});ortho.updateProjectionMatrix();
 renderer.render(elevation,ortho);
 pins.forEach(([x,y],i)=>{
  const p=V(x,y,0).project(ortho),b=$('pins').children[i];
  b.style.left=(1+p.x)*50+'%';b.style.top=(1-p.y)*50+'%'
 });
 mapDirty=false
}
function toggleMap(on){
 mapOpen=on;mapDirty=true;manual();keys.clear();
 document.body.classList.toggle('mapping',on);
 $('guide').textContent=on?'返回漫游':'导览展开';
 $('guide').setAttribute('aria-pressed',String(on));
 if(!on){select(stops.indexOf(progress));renderer.shadowMap.needsUpdate=true}
}
$('guide').onclick=()=>toggleMap(!mapOpen);
addEventListener('resize',()=>mapDirty=true);
addEventListener('keydown',e=>{if(e.code==='Escape'&&mapOpen)toggleMap(false);if(e.code==='KeyM'&&!e.repeat)toggleMap(!mapOpen)});

fly(0);playing(auto);select(0);light(0);soundIcon();requestAnimationFrame(render);
