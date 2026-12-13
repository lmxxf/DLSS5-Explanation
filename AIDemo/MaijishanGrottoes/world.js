'use strict';
const T=THREE, $=id=>document.getElementById(id), V=(...a)=>new T.Vector3(...a), C=x=>new T.Color(x),
 {sin,cos,PI,sqrt,abs,pow,floor,max,min}=Math, tau=2*PI, clamp=(x,a=0,b=1)=>max(a,min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
let seed=61983;
function rand(){return (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296}
const smooth=x=>clamp(x)**2*(3-2*clamp(x)), noiseTable=Float32Array.from({length:65536},()=>rand()*2-1);
function noise(x,y){
 const i=floor(x),j=floor(y),s=smooth(x-i),t=smooth(y-j),n=(u,v)=>noiseTable[(u&255)+((v&255)<<8)];
 return mix(mix(n(i,j),n(i+1,j),s),mix(n(i,j+1),n(i+1,j+1),s),t)
}
function fb(x,y){return noise(x,y)+.51*noise(x*2.1,y*2.1)+.26*noise(x*4.3,y*4.3)+.13*noise(x*8.6,y*8.6)}
let scene=new T.Scene(), unfolded=false;const camera=new T.PerspectiveCamera(48,1,.075,1700);
let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})}
catch(e){$('error').textContent='请开启浏览器硬件加速并启用 WebGL';throw e}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
scene.fog=new T.FogExp2(0xd2d4bf,.00275);
const sun=new T.DirectionalLight(0xffddae,2.6), hemi=new T.HemisphereLight(0xfff1dc,0xb59c8e,1.4);
scene.add(sun,hemi,sun.target);sun.target.position.set(0,60,0);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-102,right:102,bottom:-95,top:95,near:1,far:500});
sun.shadow.normalBias=.09;sun.shadow.bias=-.00018;
function mesh(g,m,parent=scene,shadow=true){
 const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=shadow;parent.add(o);return o
}
function grid(nx,ny,point,mat,shadow=true){
 const p=[],col=[],uv=[],ind=[];
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  let [v,c,u=i/nx,w=j/ny]=point(i/nx,j/ny);p.push(v.x,v.y,v.z);col.push(c.r,c.g,c.b);uv.push(u,w);
  let k=j*(nx+1)+i;if(i<nx&&j<ny)ind.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1);
 }
 let g=new T.BufferGeometry();for(let [n,a,d] of [['position',p,3],['color',col,3],['uv',uv,2]])g.setAttribute(n,new T.Float32BufferAttribute(a,d));
 g.setIndex(ind);g.computeVertexNormals();return mesh(g,mat,scene,shadow)
}
const lam=(color,opt={})=>new T.MeshLambertMaterial({color,...opt});
const baseMat=lam(0xffffff),glow=new T.MeshBasicMaterial({color:0xffbd5d}), cube=new T.BoxGeometry(), round=new T.SphereGeometry(1,18,12),
cone=new T.CylinderGeometry(.06,1,1,7),rod=new T.CylinderGeometry(1,1,1,9), foliage=new T.IcosahedronGeometry(1,0);
const batches=new Map(), dummy=new T.Object3D(), Y=V(0,1,0);
function put(g,color,pos,size,rotation=null,mat=baseMat){
 const key=g.uuid+mat.uuid;if(!batches.has(key))batches.set(key,{g,mat,items:[]});
 dummy.position.copy(pos);dummy.scale.set(...size);dummy.quaternion.identity();
 if(rotation?.isQuaternion)dummy.quaternion.copy(rotation);else if(rotation)dummy.rotation.set(...rotation);
 dummy.updateMatrix();batches.get(key).items.push([dummy.matrix.clone(),C(color)])
}
function beam(a,b,w,color,h=w,g=cube){
 const v=b.clone().sub(a);put(g,color,a.clone().lerp(b,.5),[w,v.length(),h],new T.Quaternion().setFromUnitVectors(Y,v.normalize()))
}
function flush(){
 for(const {g,mat,items} of batches.values()){
  let o=new T.InstancedMesh(g,mat,items.length);items.forEach(([m,c],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,c)});
  o.castShadow=o.receiveShadow=mat===baseMat;scene.add(o)
 }batches.clear()
}
// s follows the developed south face, increasing from the west exit to the east entrance.
// Stations were traced on the 1800 x 587 route panel, then placed on two different planes.
const sx=u=>(u-810)*.137, sy=v=>70-(v-155)*.125;
function section(s,y){
 if(unfolded)return V(s,y,0);
 let x=.86*s,z=46-.49*Math.hypot(s,6);
 z-=5.1*Math.exp(-((s+1)**2)/143);
 z+=1.68*sin(.081*s)+.7*sin(.159*s);
 // West end rolls away, eastern spur descends towards the temple saddle.
 if(s< -80){let f=clamp((-s-80)/30);x+=15*f*f;z-=24*f*f}
 if(s>93){z-=(s-93)*.63;x-=(s-93)*.48}
 if(s>62){let f=smooth((y-46)/80);x-=(s-62)*.73*f;z+=(s-62)*.32*f}
 const foot=1-.073*smooth((31-y)/36);
 const crest=99+7*cos(s*.039)-8*smooth((s-44)/41);
 const dome=sqrt(max(0,1-clamp((y-crest)/(136-crest))**1.43));
 const slope=1-.105*smooth((y-61)/55);
 let r=dome*foot;
 return V(x*r+(1-r)*5,y,-17+(z+17)*r*slope);
}
function angle(s,y=45){
 const v=section(s+.1,y).sub(section(s-.1,y));return Math.atan2(-v.z,v.x)
}
function frame(s,y,d=0){
 const p=section(s,y),a=angle(s,y);return p.add(V(d*sin(a),0,d*cos(a)))
}
const niches=[];
function niche(x,y,w,h,depth,arch=.28){niches.push({x,y,w,h,depth,arch})}
const east=sx(1206),west=sx(345),eastY=sy(376),westY=sy(445);
for(const [s,y,k] of [[east,eastY,1],[west,westY,.86]]){
 niche(s,y,7.9*k,17.8*k,2.1,.7);
 for(const sign of [-1,1])niche(s+sign*5.97*k,y,5*k,14.9*k,1.64,.85)
}
niche(44.65,70,30.3,11,4.45,.145);niche(14.4,69.6,12.6,7.9,3.1);
niche(76.5,50.75,26.8,5.5,2.7,.05);
niche(76.7,56.5,29,6.8,1,.03);
const holes=[];
function row(u1,u2,v,count,h=2.25){
 for(let j=0;j<count;j++){
  let space=(u2-u1)*.137/count,s=sx(u1)+space*(j+.46+.09*rand()),y=sy(v);
  let w=min(5.6,space*(.53+rand()*.29)),H=h*(.8+.35*rand());
  niche(s,y,w,H,1.5+rand()*.95);holes.push([s,y,w,H])
 }
}
for(let args of [
 [132,309,309,9],[127,303,343,10],[108,304,375,10],[148,298,407,5],[164,309,445,9],
 [382,550,308,7],[388,553,352,6],[465,668,396,9],[400,617,447,7],[553,656,505,5],
 [322,425,484,4],[216,451,516,3],[85,330,558,6],[448,482,249,2],[523,578,269,2],
 [795,985,360,6,3],[820,950,394,4],[953,1102,323,4,3.55],[1022,1127,375,3],
 [1069,1152,437,4],[862,1072,476,4,4.2],[1190,1310,458,3,3.3],[1340,1513,456,7,4.8],
 [844,975,561,3],[1650,1758,272,3,4],[1281,1340,376,2]
])row(...args)
const stoneMap=(()=>{
 let c=document.createElement('canvas');c.width=c.height=1024;
 let ctx=c.getContext('2d'),im=ctx.createImageData(1024,1024);
 for(let y=0,k=0;y<1024;y++)for(let x=0;x<1024;x++){
  let u=x/1024,v=y/1024;
  const n=(a,b)=>noise(u*a,v*b);
  let val=170+23*n(16,16)+35*n(64,64)+22*n(128,256)+31*n(256,256)+16*n(16,256)+35*rand();
  im.data[k++]=im.data[k++]=im.data[k++]=val;im.data[k++]=255
 }
 ctx.putImageData(im,0,0);let map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;return map
})();
const rock=new T.MeshStandardMaterial({vertexColors:true,map:stoneMap,bumpMap:stoneMap,bumpScale:.105,roughness:.94,side:T.DoubleSide});
// Conglomerate beds, eroded vertical ribs and a recessed central break.
function surface(s,y){
 const top=smooth((y-64)/23),flank=smooth((abs(s)-76)/32),rough=max(top,flank);
 const t=fb(s*.055,y*.022),flute=fb(s*.245+y*.009,y*.029);
 const bed=y+.28*t+.08*flute+.011*s;
 const layer=fb(s*.04,bed*.6),grit=fb(s*1.43,y*1.05);
 let fracture=pow(clamp(1-abs(noise(s*.137+layer*.031,y*.032))*7),2);
 const streak=pow(clamp(1-abs(noise(s*.254,y*.018))*2.6),2)*smooth((y-52)/28);
 let d=(.35+rough*1.81)*t+(.15+rough*1.23)*flute+(.12+1.12*rough)*layer+.19*grit-fracture*(.12+rough*1.24);
 let scar=smooth((21-abs(s+2+2*t))/9)*smooth((82-y)/12);
 d-=scar*1.33;
 d+=rough*.21*grit;
 // Stay behind the through walkway even where the bedding protrudes.
 if(y>66&&y<75&&s<62)d=min(d,1.12+.18*grit);
 let depth=0;
 for(let n of bands[clamp(floor(y),0,136)]){
  let dx=abs(n.x-s),dy=y-n.y,r=n.w/2;
  if(dx>r+.5)continue;
  let edge=min(r-dx,dy,n.h-dy-n.arch*(r-sqrt(max(0,r*r-dx*dx))));
  depth=max(depth,n.depth*smooth((edge+.28)/min(1.3,.45+r*.08)))
 }
 const recess=smooth(depth/1.55);
 let color=C(0xb68e79).lerp(C(0x37262a),clamp(.13+.34*rough+.22*t+.16*flute+.24*layer+streak*.43+fracture*.42));
 color.lerp(C(0xb08776),scar*.47).multiplyScalar((1-recess*.925)*max(.38,1+.28*grit+.22*layer));
 let green=smooth((y-110+7*t+3*flute+smooth((s-55)/40)*9)/13);
 color.lerp(C(0x30302c),green);
 color.multiplyScalar(1-.31*rough*smooth((y-64)/28)+.17*noise(s*1.8,y*.47));
 if(s>59)color.multiplyScalar(1-.33*smooth((s-59)/10));
 const strata=abs(sin(bed*1.07+.27*grit+.08*flute));
 color.multiplyScalar(1-rough*.45*(1-smooth(strata*3.45)));
 if(y>55&&y<75&&s< -5)color.multiplyScalar(1-.34*smooth((75-y)/4)*smooth((y-55)/4)*streak);
 return [frame(s,y,(d-depth)*smooth((136-y)/7)),color,s/14,bed/14]
}
const bands=Array.from({length:137},(_,y)=>niches.filter(n=>n.y<y+2&&n.y+n.h>y-1));
function back(u,y){
 const L=section(-110,y),R=section(134,y),a=u*PI;
 let p=R.clone().lerp(L,(1-cos(a))*.5),f=sqrt(clamp(1-(max(0,y-85)/51)**2));
 p.z-=sin(a)*f*(75+7*fb(u*9,y*.04));p.x+=sin(a*2)*6*f;
 p.z+=fb(u*130,y*.41)*2*f;
 return p
}
const clay=0xe3c399, robe=0xf2d6a4, patina=0x876448, gilt=0xe4af5e;
const smallRound=new T.SphereGeometry(1,7,5);
function statue(x,y,d,s,attendant=false,mini=false){
 const a=angle(x,y),center=frame(x,y,d),rot=new T.Quaternion().setFromAxisAngle(Y,a);
 function P(i,j,k){return V(i,j,k).multiplyScalar(s).applyQuaternion(rot).add(center)}
 function shape(g,c,i,j,k,w,h,l,tilt=0,pitch=0){
  put(g,c,P(i,j,k),[w*s,h*s,l*s],rot.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch,0,tilt))))
 }
 function oval(...args){shape(mini?smallRound:round,...args)}
 function stroke(c,width,points){
  for(let i=1;i<points.length;i++)beam(P(...points[i-1]),P(...points[i]),width*s,c,width*s,rod)
 }
 function arc(c,r,z,cy,h,w,start=0,end=tau){
  stroke(c,w,Array.from({length:49},(_,i)=>{let t=mix(start,end,i/48);return [r*cos(t),cy+h*sin(t),z]}))
 }
 const dress=attendant?0xe7c997:robe;
 shape(rod,0x87604a,0,.5,0,7,1,4.6);
 shape(rod,clay,0,1.35,0,6.4,.75,4.1);
 const profile=[[1.6,5.2,3.2],[2.6,5.85,3.6],[6,5.45,3.3],[12,5.15,3.24],[19,5.48,3.55],[24,6.28,3.8],[26,6.36,3.74],[27.6,5.6,3.4],[29,3.4,2.62],[29.3,2.3,2]];
 function radius(H){
  let j=1;while(j<profile.length-1&&H>profile[j][0])j++;
  const [h1,r1,d1]=profile[j-1],[h2,r2,d2]=profile[j],t=clamp((H-h1)/(h2-h1));
  return [mix(r1,r2,t),mix(d1,d2,t)]
 }
 if(mini){oval(dress,0,14,0,5.7,13.6,3.3);oval(dress,0,24,0,6.6,6.7,3.6)}
 else grid(90,86,(u,v)=>{
  let H=1.6+v*27.7,[r,l]=radius(H),t=u*tau,f=.11*cos(t*18+.16*H)*smooth(1-H/24);
  return [P((r+f)*sin(t),H,(l+f)*cos(t)),C(dress).multiplyScalar(.96+.08*noise(u*40,v*48)),u*1.6,v*1.4]
 },rock);
 oval(clay,0,29.5,.1,2.6,3.5,2.4);
 oval(clay,0,34.6,.48,3.85,4.65,3.52);
 oval(0x79634d,0,37.2,.02,3.96,3.12,3.33);
 oval(0x493f36,0,39.7,0,2.25,1.49,2.1);
 for(let side of [-1,1]){
  oval(clay,side*3.76,33.6,.25,.66,2.15,.69);
  oval(dress,side*5.55,22.6,0,2.12,6.32,2.42,side*.13);
  oval(clay,side*2.52,2.3,2.36,2.04,1.28,2);
 }
 if(mini)return;
 // Forehead curls, lowered eyelids, cheek planes and elongated lobes.
 for(let row=0;row<5;row++)for(let j=-6;j<=6;j++){
  let t=j*.238+.09*(row%2),rad=1-.045*row**1.65;
  oval(attendant?gilt:0x9e8362,3.7*rad*sin(t),36.85+row*.69-.45*abs(t),3.37*rad*cos(t),.48,.52,.45)
 }
 oval(clay,0,33.9,3.9,.43,1.12,.48);oval(clay,0,33.3,4.1,.61,.37,.43);
 oval(0x905241,0,32.42,3.54,.94,.16,.24);oval(0xc58362,0,32.19,3.42,.74,.18,.27);
 oval(gilt,0,35.79,3.91,.16,.18,.12);
 for(let side of [-1,1]){
  for(let i=0;i<2;i++){
   const pts=[];
   for(let k=0;k<=12;k++){
    const t=k/12,X=.51+t*2.15,H=i?34.58-.23*sin(t*PI)+.1*t:35.26+.45*sin(t*PI)-.15*t;
    pts.push([X*side,H,.51+3.52*sqrt(1-(X/3.85)**2-((H-34.6)/4.65)**2)])
   }stroke(i?0x593e2c:0x795038,i?.078:.11,pts)
  }
  oval(0x865438,side*3.84,33.85,.87,.23,1.08,.16);
  if(attendant)oval(gilt,side*3.82,31.62,.57,.38,.64,.37);
  for(let j=0;j<5;j++)oval(clay,side*(.96+j*.64),2.46,4.1,.38,.46,.49);
 }
 for(let i=0;i<16;i++){
  let t=tau*i/16;oval(0xc18560,5.75*cos(t),1.43,3.68*sin(t),1.16,.96,.91,.12*cos(t))
 }
 // Pleated garment following the torso.
 for(let row=0;row<13;row++){
  let pts=[];
  for(let j=0;j<=24;j++){
   let t=j/24*PI,H=28.18-row*1.77-(row<5?3.9:2.35)*sin(t)+.44*cos(t);
   const [r,l]=radius(H),X=-r*cos(t),z=l*sin(t);
   pts.push([X,H,z+.03])
  }stroke(row===0?gilt:0xdabe90,row===0?.34:.18,pts)
 }
 for(let side of [-1,1]){
  const raised=side<0&&!attendant;
  let X=side*(raised?5.35:3.25),H=raised?26.3:18.9;
  oval(dress,side*5.28,20.65,2.28,2.21,3.85,2.4,side*.32);
  stroke(clay,1.08,[[side*5.6,20,3],[X,H-1.15,5.3]]);
  oval(clay,X,H-1.15,5.3,1.09,1.18,1.06);
  oval(clay,X,H,5.37,1.42,1.98,.78);
  for(let j=0;j<4;j++)oval(clay,X+(j-1.5)*.64,H+2.03-.18*abs(j-1.5),5.38,.34,1.51-.17*abs(j-1),.38,.06*(1.5-j));
  oval(clay,X-side*1.29,H+.18,5.57,.49,1.25,.48,side*.54)
 }
}
const red=0x7d2e1d,wood=0x4e3029,rail=0x85321e,concrete=0xc6b7a5,snow=0xe1e6eb,slate=0x535254;
function block(s,y,d,w,h,l,c){put(cube,c,frame(s,y,d),[w,h,l],[0,angle(s,y),0])}
function portal(s,y,w,h,d,c=wood){
 block(s,y+h*.5,d,w,h,.15,0x261e1d);
 for(let j=-2;j<=2;j++)block(s+w*j*.23,y+h*.5,d+.11,.065,h,.085,c);
 for(let j=0;j<3;j++)block(s,y+h*j*.5,d+.12,w,.09,.1,c)
}
function gallery(s,y,w,h,count,depth){
 for(let i=0;i<=count;i++){
  let x=s+w*(i/count-.5);
  block(x,y+h*.5,depth,.64,h,1.32,0xbe987f);
  block(x,y+h-.59,depth,1.15,.95,1.48,0x987560);
  block(x,y+.25,depth,1,.5,1.48,0x947365);
  if(i<count){
   const a=x+w/count/2;
   portal(a,y,w/count*.77,h*.68,depth-.81);
   for(let dir of [-1,1])beam(frame(a,y+h-.32,depth+.48),frame(a+dir*w/count*.47,y+h-1.63,depth+.48),.32,0x9c7863)
  }
 }
 for(let i=0;i<count;i++){
  const a=s-w/2+i*w/count;
  beam(frame(a,y+h,depth),frame(a+w/count,y+h,depth),.73,0x94725f,1.52)
 }
}
// Polyline coordinates are in the same reference panel as the grotto stations.
const routes=[
 // West: lower return, outer landings and parallel galleries below the great triad.
 [76,577,100,558,330,558],[139,558,157,528,85,528],[159,528,188,528,202,514,444,514,457,499,659,499],
 [202,514,185,499,137,499,106,470,193,470,236,445,550,445,587,434,623,434],
 [321,514,362,482,427,482],[443,514,457,533,493,533],[498,445,518,470,547,470,552,499],
 [597,499,610,529,656,529],[610,529,592,555,1038,562,1053,548,1068,548],
 [179,445,179,408,297,408],[119,374,303,374],[119,374,172,343,307,343],[172,343,149,308,312,308],
 [380,445,399,417,452,417,468,395,636,395,668,370,685,370],
 [402,417,439,382,455,382],[523,395,544,357,601,357,618,345,647,345,668,370],
 [544,357,569,325,636,325],[569,325,553,310,395,310],[463,310,428,349,412,349],
 [533,310,580,271,609,271],[582,271,137,271],
 // The compact stack at the west end of the high traverse.
 [452,271,469,247,490,247],[469,247,454,225,435,225],[454,225,470,201,491,201],
 [470,201,453,183,437,183],[453,183,504,155,1054,159,1065,155,1277,155],
 // East upper circuit: thousand Buddha gallery and emergency exit.
 [1230,155,1243,180,1257,180,1281,204,1504,204,1564,277,1600,277,1600,248,1670,248,1682,271,1770,271],
 [1564,277,1546,277,1527,289,1479,289,1457,309,1277,309,1294,327,1309,327,1282,375,1340,375],
 // Main entrance, lower and middle seven-Buddha galleries.
 [1282,375,1124,375,1103,325,940,325,918,318,866,318,886,340,916,340],
 [1124,375,1038,375],[1175,375,1153,407,1066,407],[1153,407,1162,437,1066,437,1096,456,1114,486,1180,486],
 [1180,486,1090,486,1081,475,812,475,853,506,876,506],[1178,486,1209,505,1286,505,1339,457,1511,457,1641,358,1599,277],
 [853,506,875,526,925,526,942,545,978,545,988,561],
 [862,475,889,445,908,445],[889,445,876,420,912,393,826,393,796,375,824,357,939,357,949,373,997,373],
 [912,393,940,393],[876,420,894,420],[902,357,886,340]
];
function span(A,B,width=1.94){
 let [x,y,d]=A,[X,H,D]=B,stairs=abs(y-H)>.65,len=Math.hypot(X-x,D-d);
 let n=max(1,Math.ceil(max(len/1.25,abs(y-H)/.2)));
 if(len<.1&&stairs){
  // A stair seen end-on in the sign shifts outward across a landing.
  span(A,[x+2.2,mix(y,H,.5),d+1.35],width);span([x+2.2,mix(y,H,.5),d+1.35],B,width);return
 }
 function p(t,h=0,z=0){return frame(mix(x,X,t),mix(y,H,t)+h,mix(d,D,t)+z)}
 for(let j=0;j<n;j++){
  let a=j/n,b=(j+1)/n,mid=(a+b)/2,step=p(a).distanceTo(p(b));
  block(mix(x,X,mid),mix(y,H,mid)-.13,mix(d,D,mid),step+.075,.24,width,concrete);
 }
 let count=max(1,Math.ceil(len/2.15));
 for(let j=0;j<count;j++){
  let a=j/count,b=(j+1)/count,z=width*.48;
  beam(p(a,-.26,z),p(b,-.26,z),.27,0x665349);
  beam(p(a,-.19,z+.03),p(b,-.19,z+.03),.093,0xd0baa5);
  beam(p(a,0,z),p(a,1.09,z),.1,rail);
  beam(p(a,.17,z),p(b,.17,z),.079,rail);
  beam(p(a,1.07,z),p(b,1.07,z),.115,red);
  beam(p(a,1.135,z),p(b,1.135,z),.053,snow);
  for(let k=1;k<=6;k++)beam(p(a+(b-a)*k/7,.17,z),p(a+(b-a)*k/7,1.05,z),.046,rail);
  if(j%2===0){
   beam(p(a,-.41,-d-1.35),p(a,-.41,z),.18,0x63514b);
   beam(p(a,-1.83,-d-.9),p(a,-.49,z-.21),.14,0x735d54)
  }
 }
}
// Slender tiled canopies, not freestanding palace roofs.
function eave(a,b,y,z=1.35,w=3.25){
 let n=Math.ceil((b-a)/.41);
 for(let i=0;i<n;i+=2){
  let t=mix(a,b,(i+1)/n);
  block(t,y-.1,z,.94,.24,w,0x41352f);
  block(t,y-.25,z+w*.46,.94,.17,.19,0x573b30)
 }
 for(let j=0;j<n;j++){
  let s=mix(a,b,(j+.5)/n),up=.25*pow(abs(2*j/n-1),10);
  for(let k=0;k<3;k++){
   const q=k/3,r=(k+1)/3;
   let p=t=>frame(s,y+up+.74*(1-t)**2,z+w*(t-.5));
   beam(p(q),p(r),.485,slate,.16);
  }
 }
 for(let j=0;j<n;j+=6){
  let s=mix(a,b,j/n);beam(frame(s,y-(a===63.5?4.72:2.62),z+w*.4),frame(s,y,z+w*.4),.107,red)
 }
}

// Rebuild the same caves and paths in the visitor sign's unfolded coordinate system.
function buildFace(){
grid(806,unfolded?235:435,(u,v)=>surface(-110+244*u,unfolded?4+88*v:-7+143*v),rock);
for(let [s,y,k] of [[east,eastY,1],[west,westY,.86]]){
 statue(s,y,-.37,.395*k);
 for(let sign of [-1,1])statue(s+5.94*sign*k,y,-.14,.326*k,true)
}
flush();
for(let [s,y,w,h] of holes)portal(s,y,w*.84,h*.9,-.47);
gallery(44.65,70,28,6.85,7,-1.25);
gallery(14.4,69.65,11.4,5.83,3,-.75);
gallery(76.6,50.75,24.5,4.46,7,-.27);
for(let i=0;i<30;i++)for(let j=0;j<3;j++)block(29.3+i*1.07,82+j*1.13,.44,.39,.49,1.65,0x3e2924);
for(let i=0;i<37;i++)for(let j=0;j<6;j++)block(63.1+i*.74,57.25+j*.87,-.22,.46,.55,.26,0x674a39);
for(let i=0;i<235;i++){
 let x=-92+rand()*169,y=20+floor(rand()*8)*5.4;
 if(abs(x)<20||abs(x-east)<10||abs(x-west)<10)continue;
 block(x,y,.04,.29,.31,.68,0x3b2a26)
}
for(const route of routes){
 let last;
 for(let j=0;j<route.length;j+=2){
  let u=route[j],v=route[j+1],node=[sx(u),sy(v),v<=202?2.25:1.67];
  if(last)span(last,node);
  last=node
 }
}
eave(63.5,89.7,55.45,1.21,3.8);eave(-93,-48,58.05);eave(-92,-69,52.6);eave(-49,-7,72.9,2,3.4);
eave(64,95,34.73);eave(115,131,58.2);
flush();

}
buildFace();
grid(180,120,(u,v)=>{
 let y=v*143-7;return [back(u,y),C(0x775c50).multiplyScalar(1+.34*fb(u*60,y*.37)).lerp(C(0x32382e),smooth((y-94)/25)),u*15,v*9]
},rock);
// Approach from Ruiying Temple and the long covered bridge.
const eastEye=V(285,4,197),eastLook=V(27,42,-21),westEye=V(-139,-3.6,187),westLook=V(-14.6,35,-3.84);
function bridge(a,b,w){
 let len=a.distanceTo(b),n=Math.ceil(len/2);
 const t=b.clone().sub(a),side=V(-t.z,0,t.x).normalize(),az=Math.atan2(t.x,t.z);
 function p(i,h=0,d=0){return a.clone().lerp(b,i/n).addScaledVector(side,d).add(V(0,h,0))}
 for(let i=0;i<n;i++){
  for(let j=0;j<8;j++)put(cube,0x9e614a,p(i+(j+.5)/8),[w,.23,len/n/8+.05],[0,az,0]);
  for(let k of [-1,1]){
   let d=k*w*.48;
   beam(p(i,0,d),p(i,1.15,d),.11,red);beam(p(i,1.12,d),p(i+1,1.12,d),.14,red);
   beam(p(i,-.32,d),p(i+1,-.32,d),.42,wood);
   for(let j=0;j<7;j++)beam(p(i+j/7,0,d),p(i+j/7,1.12,d),.055,red);
   if(i%5===0)beam(p(i,0,d),V(p(i,0,d).x,-12,p(i,0,d).z),.54,0x794331)
  }
 }
}
bridge(frame(sx(1178),sy(486),1.9),V(81,12,54),3.5);
bridge(V(81,12,54),V(110,9,46),3.5);
bridge(frame(sx(76),sy(577),1.67),V(-91,4,55),2.4);
const winterMat=lam(0xffffff,{vertexColors:true,side:T.DoubleSide});
function ground(x,z){
 let shoulder=36*Math.exp(-(((x-111)/52)**2+((z-6)/65)**2));
 return -10+shoulder+2.9*fb(x*.016,z*.02)+6*sin(x*.022+z*.017)
}
grid(172,172,(u,v)=>{
 let x=(u-.5)*660,z=(.5-v)*660;return [V(x,ground(x,z),z),C(0x708497).multiplyScalar(.72+rand()*.4)]
},winterMat,false);
// Small winter crowns with individual branch systems drawn into alpha-cutout billboards.
function treeMap(pine){
 let c=document.createElement('canvas');c.width=c.height=512;
 let g=c.getContext('2d');g.lineCap='round';
 function limb(x,y,l,a,w,n){
  const X=x+l*sin(a),Y=y-l*cos(a);
  g.lineWidth=w;g.strokeStyle=n<2?'#645e58':'#403831';g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
  if(n<3||abs(a)>.48){
   g.lineWidth=max(.49,w*.49);g.strokeStyle='rgba(238,243,246,.88)';g.beginPath();g.moveTo(x,y-w*.45);g.lineTo(X,Y-w*.45);g.stroke()
  }
  if(n<=0)return;
  for(let j=-1;j<=1;j++)limb(X,Y,l*(.59+rand()*.24),a*.88+j*(.24+rand()*.51)+rand()*.24-.12,w*.64,n-1)
 }
 if(pine){
  g.fillStyle='#382f27';g.fillRect(250,64,12,448);
  for(let i=0;i<3800;i++){
   let y=50+rand()*363,r=(.22+rand()*.24)*y,x=256+r*(2*rand()-1),size=1+rand()*6;
   g.fillStyle=['#192728','#213534','#34423b','#263633'][floor(rand()*4)];g.beginPath();g.ellipse(x,y,size*1.18,size,.6,0,tau);g.fill();
   if(rand()<.7){g.fillStyle='#c8d2d6';g.beginPath();g.ellipse(x,y-size*.86,size*.93,size*.32,.31,0,tau);g.fill()}
  }
 }else{
  limb(256,518,141,0,14,7);limb(255,438,115,-.51,9,6);limb(260,463,108,.52,9,6)
 }
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map
}
const trees=[false,false,false,true,true].map(pine=>new T.MeshBasicMaterial({map:treeMap(pine),alphaTest:.34,side:T.DoubleSide}));
const quad=new T.PlaneGeometry();
function tree(p,h,dir=0,kind=floor(rand()*5)){
 const w=h*(.47+.41*rand()),col=C(0x889db1).lerp(C(0xffecce),smooth((p.y+5)/156)*.77+.18*noise(p.x*.07,p.z*.06)).multiplyScalar(.34+rand()*.57);
 for(let i=0;i<2;i++)put(quad,col,p.clone().add(V(0,h*.47,0)),[w,h,1],[0,dir+i*PI/2,0],trees[kind])
}
// Keep the two reference sightlines open while filling the valley floor.
const savedForestSeed=seed;
for(let i=0;i<7200;i++){
 const x=rand()*470-235,z=rand()*348-203;
 if(z<46-.48*abs(x)&&abs(x)<84||z>60&&x< -22||x>145&&z>55)continue;
 let h=6+rand()*14;if(x< -36&&z>36)h*=.7;
 tree(V(x,ground(x,z)-1,z),h,rand()*PI)
}
seed=savedForestSeed;
for(let i=0;i<3400;i++){
 let x=rand()*420-210,z=rand()*340-170;
 if(z<43-.48*abs(x)&&abs(x)<84||z>61&&x< -25||x>145&&z>55)continue;
 tree(V(x,ground(x,z)-1,z),5+rand()*10,rand()*PI)
}
for(let i=0;i<1700;i++){
 let u=rand(),h=107+rand()*28,s=u*220-110;
 if(i%2===0)tree(back(u,h),3+rand()*7,rand()*PI,3+i%2);
 else if(h>109+fb(s*.067,2)*6)tree(surface(s,h)[0],3+rand()*7,rand()*PI,rand()<.68?3:1)
}
for(let i=0;i<1100;i++){
 let u=rand()*.53,y=52+rand()*76;
 tree(back(u,y),5+rand()*9,rand()*PI)
}
for(let i=0;i<550;i++){
 let s=rand()*54+72,h=50+rand()*58;
 if(h<106-(s-74)*.65)continue;
 tree(surface(s,h)[0],3+rand()*6,rand()*PI)
}
for(let i=0;i<210;i++){
 let s=rand()*48+60,y=136-(s-47)*1.15+rand()*12;
 tree(surface(s,y)[0],3+rand()*7,.6)
}
for(let j=0;j<5;j++)put(rod,0xb8a38f,V(5,136.5+j*1.25,-17),[2.1-j*.26,1.26,2.1-j*.26]);
put(cone,slate,V(5,143.5,-17),[1.2,2.1,1.2]);
function local(eye,aim){
 const f=aim.clone().sub(eye);f.y=0;f.normalize();const r=V(-f.z,0,f.x),yaw=Math.atan2(-f.x,-f.z);
 function p(x,y,z){return eye.clone().addScaledVector(f,z).addScaledVector(r,x).add(V(0,y,0))}
 function box(x,y,z,w,h,l,c,tilt=0){put(cube,c,p(x,y,z),[w,h,l],[tilt,yaw,0,'YXZ'])}
 return {f,r,p,box,yaw}
}
function plaza(){
 const {p,box,yaw}=local(eastEye,eastLook);
 const pavingMap=stoneMap.clone();pavingMap.repeat.set(.29,.29);pavingMap.needsUpdate=true;
 const paver=lam(0xffffff,{map:pavingMap});const paving=lam(0xc0bab1,{map:stoneMap});
 grid(70,54,(u,v)=>[p((u-.5)*50,-1.717,36*(1-v)),C(0xffffff),u*10,v*7.2],paving,false);
 for(let j=0;j<36;j++)for(let i=-24;i<25;i++)put(cube,C(0xa69f97).multiplyScalar(.75+rand()*.38),p(i,-1.755,j),[.988,.091,.984],[0,yaw,0],paver);
 box(0,-.76,29,42,2.06,.47,0x9f4234);box(0,-1.48,29,42,.66,.56,0x68635b);
 function roof(x,h,z,w,d){
  for(let k of [-1,1]){
   box(x,h,z+k*d*.5,w,.19,d*1.1,slate,k*.39);
   box(x,h+.137,z+k*d*.5,w,.084,d*1.1,snow,k*.39)
  }
  for(let j=-floor(w*5);j<=floor(w*5);j++){
   box(x+j*.1,h-d*.18,z-d,.069,.14,.117,0x363535)
  }
  box(x,h+d*.2+.12,z,w+.22,.16,.19,slate);
  for(let k of [-1,1])box(x+k*w*.49,h+d*.2+.25,z,.11,.37,.19,slate)
 }
 roof(0,.39,29,42,.72);
 for(let j=-1;j<=1;j++){
  let x=3.22+j*2.58,h=j===0?2.23:1.58;
  box(x,0,28,2.53,3.42,1.3,0x8f352b);
  box(x,-.35,27.27,1.81,2.59,.2,0x352e2b);
  for(let i of [-1,1]){box(x+i*1.11,0,27.1,.26,3.65,.31,red);box(x+i*1.11,-1.33,27.1,.37,.65,.41,0x625f60)}
  box(x,h-.53,27.15,2.78,.4,.58,0x284948);roof(x,h,27.83,j===0?3.33:2.78,1.49);
  roof(x,h+.36,29.5,2.89,1.08)
 }
 for(let i=0;i<4;i++)box(3.1,-1.71+i*.09,26+i*.28,9.7,.16,.46,0x827d77);
 box(3.1,-.51,26.8,1.12,1.95,.3,0xc8c6b8);
 for(let j=-2;j<=1;j++){
  box(-4.3+j*1.9,-.68,27.8,1.83,1.66,.17,0x282b2a);
  box(-4.3+j*1.9,-.55,27.67,1.64,1.05,.1,j===0?0x889a94:0x605951)
 }
 roof(-5.3,.22,27.66,8.22,.62);
 for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k+=2){
  box(3.1+j*2.58+k*.89,-.31,26.97,.16,2.51,.14,0x315067)
 }
 for(let j=0;j<140;j++){
  let x=-4+rand()*37;tree(p(x,-3,62+rand()*14),4+rand()*4.6+max(0,x)*.58,yaw)
 }
 for(let i=0;i<120;i++){
  let x=rand()*72-36;tree(p(x,-2,37+rand()*27),2.7+rand()*4.2+max(0,x)*.47,yaw)
 }
 for(let i=0;i<80;i++){
  let x=-20+rand()*58;
  tree(p(x,-4,91+rand()*11),10+rand()*4+9*smooth((x+17)/24)+max(0,x)*.37,yaw)
 }
 for(let i=0;i<18;i++)tree(p(-14-rand()*9,-2,20+rand()*10),8+rand()*12,yaw)
 for(let i=0;i<26;i++)tree(p(16+rand()*7,-2,22+rand()*10),9+rand()*10,yaw)
}
function westApproach(){
 const {p,box,yaw}=local(westEye,westLook);
 const wseed=seed;
 for(let i=0;i<76;i++){
  let d=rand()*34+28,x=(.15+rand()*.4)*d;
  tree(p(x,-4,d),d*(.26+rand()*.18),yaw,rand()>.45?3:1)
 }
 seed=wseed;
 for(let j=0;j<17;j++)box(-4.1,-2.66+j*.109,4+j*.45,2.9,.17,.46,0x96877a);
 for(let i=0;i<2;i++)box(-4.1+i*1.14,-.35,11,.08,1.56,.09,red);
 box(-3.53,.43,11,1.22,.1,.12,red);
 const wallSeed=seed;for(let j=0;j<70;j++){
  let x=-2.83+j*.2,dy=x*.088-.83;
  for(let k=0;k<10;k++)put(foliage,C(0x684d40).multiplyScalar(.66+rand()*.64),p(x+rand()*.15,dy-k*.16-rand()*.08,8.83),[.17,.156,.113],[0,yaw,rand()]);
  box(x,-1.65+dy,10,.21,3.31,2.2,0x53392b);box(x,.05+dy,10,.22,.13,2.3,snow)
 }
 seed=wallSeed;for(let k=0;k<1400;k++)rand();for(let j=-2;j<=6;j++){
  box(j*2,-.3+j*.176,9.6,.19,1.16,.21,0xa9a398);box(j*2+.94,.02+j*.176,9.6,2,.12,.14,0xaeaba1)
 }
 for(let j=0;j<38;j++){
  let z=26+rand()*19,x=(rand()>.5?1:-1)*(.36+rand()*.22)*z;
  tree(p(x,-4,z),z*((x<0?.27:.4)+.18*rand()),yaw,j%4)
 }
 for(let j=0;j<105;j++){
  let z=38+rand()*52,x=(rand()-.5)*z*1.28;
  tree(p(x,-4,z),3.8+z*(.03+.06*rand()+.235*smooth((abs(x/z+.09)-.133)/.18)),yaw)
 }
 box(3.85,.66,13,1.91,1.29,.27,0x6c6865);box(3.85,.66,12.83,1.72,1.1,.14,0x344349);
 for(let j=0;j<3;j++)box(3.85,.84-j*.155,12.73,1.12-j*.18,.047,.03,0xb3aba3)
}
plaza();westApproach();flush();
for(let j=0;j<6;j++){
 let rad=442+j*82;
 grid(1350,18,(u,v)=>{
  let a=u*tau,r=rad+58*(1-v)+16*sin(7*a+j),x=r*sin(a),z=r*cos(a);
  let h=21+j*17+fb(x*.008,z*.008)*37+15*sin(a*5)+fb(x*.042,z*.042)*8+3*noise(x*.3,z*.3);
  return [V(x,-65+v*(73+h)+7*fb(x*.025+v,z*.025),z),C(0x29455c).multiplyScalar(.68+.32*v+.23*noise(x*.1,z*.1)).lerp(C(0xb8cdd6),.64*pow(1-v,1.8))]
 },lam(0xffffff,{vertexColors:true,side:T.DoubleSide}),false)
}
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{
 strata:{value:stoneMap},high:{value:C(0x5b9aac)},low:{value:C(0xffd6a3)},solar:{value:V(-.68,.34,-.56).normalize()},night:{value:0}
},vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec3 dir;uniform vec3 high,low,solar;uniform float night;uniform sampler2D strata;
void main(){vec3 v=normalize(dir);float g=max(dot(v,solar),0.);
vec3 c=mix(low,high,smoothstep(.01,.34,v.y));
float radius=length(v-solar);
vec2 uv=v.xz/(max(v.y,.001)+.085);
float wisps=texture2D(strata,vec2(.5,.24)+uv*vec2(.047,.15)).r;
c=mix(c,vec3(1.,.89,.74),.22*(1.-night)*smoothstep(.59,.94,wisps)*smoothstep(.01,.14,v.y));
c+=mix(vec3(1.,.52,.16),vec3(.24,.48,.87),night)*(.45*exp(-radius*9.)+.45*exp(-radius*34.));
c+=mix(vec3(1.,.57,.2),vec3(.4,.6,.9),night)*(pow(g,18.)*.19+pow(g,200.)*.21+smoothstep(.99976,.9998,g)*2.);
float star=fract(sin(dot(floor(v*650.),vec3(13.7,83.9,65.4)))*43512.);
c+=night*step(.9987,star)*smoothstep(.06,.39,v.y)*.8;
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`});
const sky=mesh(new T.SphereGeometry(1100,48,32),skyMat,scene,false);
const mist=[];
let cloud=document.createElement('canvas');cloud.width=512;cloud.height=128;
let ctx=cloud.getContext('2d'),data=ctx.createImageData(512,128);
for(let j=0,k=0;j<128;j++)for(let i=0;i<512;i++){
 let u=i/512,v=j/128;
 data.data[k++]=data.data[k++]=data.data[k++]=255;data.data[k++]=220*pow(sin(u*PI)*sin(v*PI),1.45)*clamp(.56+.34*fb(u*8,v*3)+.14*fb(u*34,v*10))
}
ctx.putImageData(data,0,0);let vapor=new T.CanvasTexture(cloud);
for(let i=0;i<95;i++){
 let a=rand()*tau,r=i<22?96+rand()*100:250+rand()*350;
 let o=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,opacity:i<22?.13:.48,depthWrite:false,fog:false}));
 o.position.set(sin(a)*r,i<22?rand()*16-10:rand()*115,r*cos(a));o.scale.set(r*1.25,r*.18,1);o.userData.x=o.position.x;scene.add(o);mist.push(o)
}
// Billows between foothills and cliff, with gaps along the central sightline.
for(let j=0;j<36;j++){
 const a=tau*j/36,r=145+58*noise(j,3);
 const o=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,opacity:.49,depthWrite:false,fog:false}));
 o.position.set(r*sin(a),14+13*noise(j,6)-10*cos(a),r*cos(a));
 o.scale.set(170,31+8*noise(j,13),1);o.userData.x=o.position.x;
 scene.add(o);mist.push(o)
}
// Snowfall in a camera-centred volume; particle positions remain in world space during travel.
const flakes=new T.BufferGeometry();
const flakePositions=Float32Array.from({length:27600},()=>rand()*100-50);
flakes.setAttribute('position',new T.BufferAttribute(flakePositions,3));
const snowField=new T.Points(flakes,new T.ShaderMaterial({
 uniforms:{clock:{value:0}},transparent:true,depthWrite:false,
 vertexShader:`uniform float clock;varying float fade;
 void main(){
 vec3 p=position+vec3(clock*.63+sin(position.y+clock),-clock*(1.2+.48*sin(position.x)),.3*cos(position.z+clock));
 p=mod(p-cameraPosition+50.,100.)-50.;
 vec4 eye=viewMatrix*vec4(cameraPosition+p,1.);
 fade=.76*smoothstep(1.,6.,-eye.z)*(1.-smoothstep(30.,49.,length(p)));
 gl_PointSize=clamp(43./max(1.,-eye.z),1.,5.);
 gl_Position=projectionMatrix*eye;}`,
 fragmentShader:`varying float fade;void main(){gl_FragColor=vec4(1.,.98,.94,fade*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5))));}`
}));
snowField.frustumCulled=false;scene.add(snowField);
const birds=[];
for(let i=0;i<12;i++){
 let body=new T.Group(),wings=[];
 for(let s of [-1,1]){
  let g=new T.BufferGeometry().setFromPoints([V(0,0,.35),V(s*.72,.16,.04),V(s*1.36,0,-.4),V(0,0,.35),V(s*1.36,0,-.4),V(0,0,-.25)]);
  wings.push(mesh(g,new T.MeshBasicMaterial({color:0x342c25,side:T.DoubleSide}),body,false))
 }
 scene.add(body);birds.push({body,wings})
}
function animateWorld(t){
 sky.position.copy(camera.position);snowField.material.uniforms.clock.value=t;
 mist.forEach((o,i)=>{o.position.x=o.userData.x+24*sin(t*.028+i);o.material.color.copy(scene.fog.color)});
 birds.forEach(({body,wings},i)=>{
  let a=t*.084+i*.087+1.65;body.position.set(104*cos(a),81+8*sin(a*3)+4*sin(i*37),78*sin(a)+sin(i*13)*6);
  body.rotation.y=-a-PI/2;body.rotation.z=.19*cos(a*3);
  wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.17+.38*sin(t*5+i)*smooth((sin(t*.7+i)+.3)*2)))
 })
}
const bellAnchor=frame(74.85,54.99,2.66),bronze=new T.Group();
bronze.position.copy(bellAnchor);bronze.scale.setScalar(.8);scene.add(bronze);
const bellProfile=[[.01,-.55],[.34,-.55],[.45,-.64],[.51,-.83],[.56,-1.65],[.61,-1.96],[.72,-2.15],[.77,-2.19],[.77,-2.27],[.67,-2.27],[.52,-2.03],[.45,-1.58],[.35,-.82],[.01,-.72]];
mesh(new T.LatheGeometry(bellProfile.map(v=>new T.Vector2(...v)),48),new T.MeshStandardMaterial({color:0x567061,metalness:.28,roughness:.58,side:T.DoubleSide}),bronze);
const brass=new T.MeshStandardMaterial({color:0xd1974a,metalness:.46,roughness:.46});
for(let [y,r] of [[-.78,.51],[-.91,.52],[-1.45,.56],[-1.52,.56],[-1.93,.61],[-2.2,.765]]){
 let ring=mesh(new T.TorusGeometry(r,.022,6,48),brass,bronze);ring.rotation.x=PI/2;ring.position.y=y
}
for(let j=0;j<3;j++)for(let i=0;i<18;i++){
 let t=tau*i/18,b=mesh(smallRound,brass,bronze);b.scale.setScalar(.043);b.position.set(.54*sin(t),-1.03-.14*j,.54*cos(t))
}
for(let j=-8;j<2;j++){
 let link=mesh(new T.TorusGeometry(.16,.05,7,24),brass,bronze);link.rotation.y=j*PI/2;link.position.y=-.14-.28*j
}
const clapper=mesh(rod,brass,bronze);clapper.scale.set(.046,1.89,.046);clapper.position.y=-1.6;
const weight=mesh(round,brass,bronze);weight.scale.set(.13,.17,.13);weight.position.y=-2.52;
