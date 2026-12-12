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
const scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.075,1700);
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
// Wrap arc length around an elliptical core. The final forty metres roll into a wooded dome.
function frame(x,y,d=0){
 let a=x/72,r=sqrt(max(.00001,1-clamp((y-94)/41)**2));
 return V((76*r+d)*sin(a)-max(0,y-94)*.18,y,(57*r+d)*cos(a)-22)
}
const niches=[];
function niche(x,y,w,h,depth){niches.push({x,y,w,h,depth})}
niche(7,25,43,53,13);
for(let side of [-1,1]){
 for(let level=0;level<7;level++){
  let x=level===0||level>=6?0:(side<0?16:30);
  while(x<100){
   let w=3+rand()*6,h=3+rand()*6;
   if(x>70&&rand()<.35){x+=10;continue}
   niche(side*(x+w*.5+1.2),13+level*12,w,h,2.4+w*.4);x+=w+2+rand()*3
  }
 }
}
for(let x=-61;x<64;x+=10.4)niche(x,96,8,7,4);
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
const rock=lam(0xffffff,{vertexColors:true,map:stoneMap,side:T.DoubleSide});
grid(704,304,(u,v)=>{
 let a=(u-.5)*2,x=Math.sign(a)*(abs(a)<.72?abs(a)*146:105.12+(abs(a)-.72)*(PI*72-105.12)/.28),y=v*145-10;
 let outside=1-smooth((109-abs(x))/37)*smooth((114-y)/19)*smooth((y-1)/11);
 let seam=fb(x*.043,y*.019),crag=fb(x*.18,y*.066);
 let layer=y+.04*x+seam*1.6+crag*.28;
 let d=(1.24+outside*4.4)*seam+(.61+outside*1.85)*crag+.27*fb(x*1.3,y*.9)+.2*noise(x*.08,layer*1.8);
 let cut=0;
 for(let n of niches){
  if(abs(n.x-x)>n.w*.55+1||y<n.y-1||y>n.y+n.h+1)continue;
  let dx=abs(x-n.x),dy=y-n.y,r=n.w*.5;
  let edge=min(r-dx,dy,n.h-dy-(r-sqrt(max(0,r*r-dx*dx)))*.83);
  if(edge>-.5)cut=max(cut,n.depth*smooth((edge+.5)/min(2.8,.5+n.w*.112)))
 }
 let fissure=pow(max(0,1-abs(fb(x*.112+layer*.005,y*.024))*8),2);
 d-=fissure*(.35+outside*1.8);
 let lichen=smooth((y-99+seam*6+5*crag)/26);
 let c=C(0xc79974).lerp(C(0x815341),clamp(.44+.26*seam+.15*crag+.18*noise(x*.06,layer*.7)))
  .lerp(C(0x4d5640),lichen).multiplyScalar((1-.41*fissure+.2*crag+.15*noise(x*.3,layer*2))*(1-.9*smooth(cut/4)));
 let pos=frame(x,y,(d-cut)*smooth((135-y)/7));pos.y+=outside*1.7*crag*smooth((135-y)/7);
 return [pos,c,x/23,layer/23]
},rock);
// Sculpt in a local vertical frame, facing out of the cliff.
const clay=0xc99c69, robe=0xac7250, patina=0x45695e, gilt=0xe4af5e;
const smallRound=new T.SphereGeometry(1,7,5);
function statue(x,y,d,s,attendant=false,mini=false){
 const a=x/72,center=frame(x,y,d),rot=new T.Quaternion().setFromAxisAngle(Y,a);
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
 const dress=attendant?0x94634b:robe;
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
 oval(0x473932,0,37.2,.02,3.96,3.12,3.33);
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
  oval(attendant?gilt:0x514137,3.7*rad*sin(t),36.85+row*.69-.45*abs(t),3.37*rad*cos(t),.48,.52,.45)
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
 // Halo and carved rays.
 oval(patina,0,34,-3.5,7.6,7.7,.56);
 for(let r of [4.8,5.2,6.9,7.5])arc(gilt,r,-2.93,34,r,.13);
 for(let i=0;i<36;i++){
  let t=tau*i/36;stroke(0xc39150,.1,[[5.45*cos(t),34+5.45*sin(t),-2.91],[6.7*cos(t+.05),34+6.7*sin(t+.05),-2.91]])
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
  }stroke(row===0?gilt:0xc88d60,row===0?.34:.18,pts)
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
statue(7,25,-2.2,1.18);
statue(-7.35,25,-1.55,.81,true);statue(21.35,25,-1.55,.81,true);
for(let n of niches.slice(1))if(n.w>4&&rand()>.28)statue(n.x,n.y+.05,-1.6,min(n.h/49,n.w/22),false,true);
flush();
const red=0x973b23,wood=0x613623,oak=0xad7143,teal=0x254c4b,tile=0x334347;
function walk(x1,x2,y1,y2,offset=3.6,width=3.8){
 let steps= Math.ceil(max(abs(x2-x1)/.64,abs(y2-y1)/.22)),stride=abs(x2-x1)/steps;
 function p(i,z=0,h=0){return frame(mix(x1,x2,i/steps),mix(y1,y2,i/steps)+h,offset+z)}
 for(let i=0;i<steps;i++){
  let a=p(i+.5),ang=mix(x1,x2,(i+.5)/steps)/72;
  put(cube,C(oak).multiplyScalar(.7+rand()*.37),a,[stride*1.16,.26,width],[0,ang,0]);
  if(i%8===0){
   beam(p(i,-offset-3,-.49),p(i,width*.57,-.49),.43,wood);
   beam(p(i,-offset-1,-5),p(i,width*.47,-.65),.32,wood);
   beam(p(i,-offset-1,-3.9),p(i,width*.26,-.67),.22,red);
  }
 }
 for(let side of [-1,1]){
  let z=side*(width*.5-.16);
  for(let i=0;i<=steps;i+=2){
   let major=i%6===0;
   let station=abs(mix(x1,x2,i/steps)),opening=station<50?abs(station-(x1<0&&x2<0?23:32)):abs(station-(x1<0&&x2<0?55:64));
   if(y1===y2&&side===1&&opening<1.6)continue;
   beam(p(i,z,-.22),p(i,z,major?1.62:1.28),major?.19:.105,major?red:wood);
   if(major)put(cube,0xd4964f,p(i,z,1.65),[.25,.1,.25]);
   if(i<steps)for(let h of [-.27,.42,1.3])beam(p(i,z,h),p(min(i+2,steps),z,h),h<0?.33:.15,h===1.3?red:wood)
  }
 }
}
for(let i=0;i<8;i++){
 let y=13+i*12,l=i===7?65:87;
 if(i>=2&&i<=5){walk(-l,-13,y,y);walk(27,l,y,y)}
 else walk(-l,l,y,y)
 if(i<7)for(let side of [-1,1]){
  let x=side*((i%2)?29:61)+(side<0?6:3);
  let end=x+(i%2?32:-32)*side;
  walk(x,end,y,y+12,7.18,3.8);
  for(let [X,H] of [[x,y],[end,y+12]]){
   put(cube,oak,frame(X,H,7.16),[3.4,.31,3.99],[0,X/72,0]);
   beam(frame(X,H-4,-.3),frame(X,H-.31,8.93),.35,wood)
  }
 }
}
function lantern(x,y,z){
 let p=frame(x,y,z);
 beam(p,p.clone().add(V(0,1,0)),.045,wood);
 put(round,0xff7850,p,[.43,.61,.43],null,glow);
 for(let a of [-.52,.52])put(rod,gilt,p.clone().add(V(0,a,0)),[.31,.12,.31]);
 beam(p,p.clone().add(V(0,-1.13,0)),.09,red)
}
function temple(x,y,bays,scale){
 let w=bays*3.65*scale,top=y+5.7*scale;
 for(let i=0;i<=bays;i++){
  let X=x+(i/bays-.5)*w;
  beam(frame(X,y,5),frame(X,top,5),.29*scale,red,.29*scale,rod);
  for(let j=0;j<3;j++)beam(frame(X-.48-j*.23,top-.88+j*.34,5),frame(X+.48+j*.23,top-.88+j*.34,5),.32,j===1?gilt:teal);
  if(i%2===0)lantern(X,top-1.53,5.75);
 }
 for(let j=0;j<bays;j++)for(let k=0;k<2;k++)beam(frame(x-w/2+j*w/bays,top-k*.43,5),frame(x-w/2+(j+1)*w/bays,top-k*.43,5),.46,k?red:teal);
 for(let side of [-1,1]){
  function roof(t,r){
   let up=pow(abs(2*t-1),5);
   return frame(x+(t-.5)*(w+2+2*r),top+scale*(.43+2.8*(1-r)**2+up*(.65+1.35*r)),3+side*4.8*r)
  }
  for(let j=0;j<48;j++){
   let t=j/48,t1=(j+1)/48;
   for(let k=0;k<6;k++){
    let p=roof(t,k/6),q=roof(t,(k+1)/6);
    beam(p,q,.14,tile,.14,rod);
    let a=roof(t1,k/6),b=roof(t1,(k+1)/6);
    let g=new T.BufferGeometry().setFromPoints([p,q,a,a,q,b]);g.computeVertexNormals();
    roofParts.push(...g.attributes.position.array)
   }
   beam(roof(t,1),roof(t1,1),.31,teal);beam(roof(t,0),roof(t1,0),.44,tile);
  }
 }
}
const roofParts=[];
temple(-37,85,8,1.18);temple(14,85,10,1.28);temple(55,61,5,1);temple(-51,37,4,1);temple(4,97,5,.94);
let roofs=new T.BufferGeometry();roofs.setAttribute('position',new T.Float32BufferAttribute(roofParts,3));roofs.computeVertexNormals();mesh(roofs,lam(0x45615a,{side:T.DoubleSide}));
flush();
// Forest and receding folds of the Qinling range.
function pine(p,h){
 const c=C([0x293f2a,0x345437,0x5a6c38,0x536639,0x244938,0x605f2c][floor(rand()*6)]).multiplyScalar(.72+rand()*.56);
 put(rod,wood,p.clone().add(V(0,h*.38,0)),[h*.032,h*.84,h*.032]);
 for(let i=0;i<3;i++){
  let r=h*(.415-.063*i);put(foliage,c.clone().multiplyScalar(.65+.31*i),p.clone().add(V(h*.125*cos(i*2),h*(.51+i*.155),h*.125*sin(i*2))),[r,h*.29,r],[rand()*.55,rand()*3,.3*rand()])
 }
}
function ground(x,z){return -13+max(0,1-Math.hypot(x,z+26)/110)*28+fb(x*.018,z*.018)*8}
grid(146,146,(u,v)=>{
 let x=(u-.5)*540,z=(.5-v)*540;return [V(x,ground(x,z),z),C(0x475633).multiplyScalar(.75+rand()*.5)]
},lam(0xffffff,{vertexColors:true}),false);
for(let i=0;i<3600;i++){
 let x=rand()*390-195,z=rand()*340-170;
 if(Math.hypot(x/75,(z+22)/57)<.93)continue;
 pine(V(x,ground(x,z)-.9,z),4+rand()*10)
}
for(let i=0;i<900;i++){
 let t=rand()*tau,r=sqrt(rand()),h=94+41*sqrt(1-r*r),p=frame(t*72,h,-1);
 if(h<111&&cos(t)>.2)continue;
 pine(p,2+rand()*6)
}
for(let i=0;i<175;i++){
 let x=rand()*270-135,y=rand()*100+4;
 if(abs(x)<96)continue;
 let p=frame(x,y,-2);put(foliage,0x4d592e,p,[3+rand()*2,1+rand(),3.2])
}
flush();
for(let j=0;j<6;j++){
 let rad=334+j*82;
 grid(300,22,(u,v)=>{
  let a=u*tau,r=rad+58*(1-v)+16*sin(7*a+j),x=r*sin(a),z=r*cos(a);
  let h=37+j*14+fb(x*.008,z*.008)*37+15*sin(a*5);
  return [V(x,-65+v*(73+h)+7*fb(x*.025+v,z*.025),z),C(0x446460).multiplyScalar(.58+.38*v+.2*noise(x*.1,z*.1))]
 },lam(0xffffff,{vertexColors:true,side:T.DoubleSide}),false)
}
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{
 high:{value:C(0x5b9aac)},low:{value:C(0xffd6a3)},solar:{value:V(-.68,.34,-.56).normalize()},night:{value:0}
},vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec3 dir;uniform vec3 high,low,solar;uniform float night;
void main(){vec3 v=normalize(dir);float g=max(dot(v,solar),0.);
vec3 c=mix(low,high,smoothstep(-.16,.36,v.y));
c+=mix(vec3(1.,.57,.2),vec3(.4,.6,.9),night)*(pow(g,10.)*.42+pow(g,200.)*.56+smoothstep(.99942,.99955,g)*2.);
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
 let o=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,opacity:i<22?.44:.68,depthWrite:false,fog:false}));
 o.position.set(sin(a)*r,i<22?rand()*32-8:rand()*115,r*cos(a));o.scale.set(r*1.25,r*.18,1);o.userData.x=o.position.x;scene.add(o);mist.push(o)
}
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
 sky.position.copy(camera.position);
 mist.forEach((o,i)=>{o.position.x=o.userData.x+24*sin(t*.028+i);o.material.color.copy(scene.fog.color)});
 birds.forEach(({body,wings},i)=>{
  let a=t*.084+i*.087+1.65;body.position.set(104*cos(a),81+8*sin(a*3)+4*sin(i*37),78*sin(a)+sin(i*13)*6);
  body.rotation.y=-a-PI/2;body.rotation.z=.19*cos(a*3);
  wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.17+.38*sin(t*5+i)*smooth((sin(t*.7+i)+.3)*2)))
 })
}
// A cast bell on the outside crossbeam of the upper gallery.
const bellAnchor=frame(10.34,89.16,6.36),bronze=new T.Group();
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
