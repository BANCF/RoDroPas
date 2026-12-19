import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const std=(c,r=.6,m=0,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const M={pla:std('#f1f1ee',.62),dark:std('#23262b',.5),pcb:std('#15181c',.45),blue:std('#1c5fb0',.45),green:std('#1d6b45',.5),metal:std('#c9ccd0',.28,.95),gold:std('#d9b45a',.35,.9),orange:std('#ee6a24',.5),
 pA:new T.MeshPhysicalMaterial({color:'#1f6fe0',roughness:.25,transmission:.25,thickness:1,side:2}),pB:new T.MeshPhysicalMaterial({color:'#ff7a1f',roughness:.25,transmission:.25,thickness:1,side:2}),
 red:std('#d1262b',.5),black:std('#121212',.5),white:std('#f4f4f4',.5),wblue:std('#2457c9',.5),bat:std('#c9cfd8',.32,.35),yellow:std('#f0c419',.6)};
export let TAG='';const add=(g,geo,mat,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,mat);m.userData.tag=TAG;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m};
const box=(g,w,h,d,mat,x,y,z,r=0)=>add(g,r?new RoundedBoxGeometry(w,h,d,4,r):new T.BoxGeometry(w,h,d),mat,x,y,z);
const cyl=(g,r,h,mat,x,y,z,r2=r)=>add(g,new T.CylinderGeometry(r2,r,h,40),mat,x,y,z);
const wire=(g,pts,mat,r=.55)=>add(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),40,r,8),mat);
function label(txt,w,h,o={}){const c=document.createElement('canvas');const k=12;c.width=w*k;c.height=h*k;const x=c.getContext('2d');if(o.bg){x.fillStyle=o.bg;x.fillRect(0,0,c.width,c.height)}x.fillStyle=o.fg||'#222';x.font=`${o.wt||600} ${(o.s||4)*k}px Inter`;x.textAlign='center';x.textBaseline='middle';txt.split('\n').forEach((t,i,a)=>x.fillText(t,c.width/2,c.height/2+(i-(a.length-1)/2)*(o.s||4)*k*1.25));
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,transparent:true,roughness:.6}));m.rotation.x=-Math.PI/2;return m}
function prop(cw){const g=new T.Group(),mat=cw?M.pA:M.pB,s=cw?1:-1;
 for(const k of [0,1]){const n=30,m=8,p=[],ix=[];for(let i=0;i<=n;i++){const u=i/n,r=2+u*30.5,ch=(2.2+6.2*Math.pow(Math.sin(Math.PI*Math.min(1,.12+u*.8)),.9))*(u>.93?Math.sqrt(Math.max(.02,1-((u-.93)/.07)**2)):1),a=(34-24*u)*Math.PI/180;for(let j=0;j<=m;j++){const c=(j/m-.5)*ch;p.push(r,s*c*Math.sin(a)+.5*(1-(2*j/m-1)**2),c*Math.cos(a))}}
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;ix.push(a,a+1,b,b,a+1,b+1)}
  const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setIndex(ix);q.computeVertexNormals();const b=add(g,q,mat);b.rotation.y=k*Math.PI}
 cyl(g,2.6,3.6,mat,0,0,0);return g}
function esp(g){// dai theo z, USB phia sau (+z)
 box(g,28,1.6,52,M.pcb,0,0,0,.6);box(g,18,.9,25.5,M.dark,0,1.2,-13.5);box(g,15.6,2.4,17.5,M.metal,0,2.6,-11);
 for(let i=0;i<5;i++)box(g,.5,.1,5,M.gold,-5+i*2.5,1.75,-23);
 box(g,8,2.8,6,M.metal,0,2.1,24.5,.5);box(g,5,1.4,5,M.dark,5,1.5,10);box(g,4,1.6,6,M.dark,-5,1.5,9);
 for(const x of[-8.5,8.5]){box(g,4,1.6,3.4,M.metal,x,1.6,21.5);cyl(g,.9,1.2,M.dark,x,2.8,21.5)}
 for(const x of[-12.7,12.7]){box(g,2.4,2.4,38,M.dark,x,-2,0);for(let i=0;i<15;i++)cyl(g,.7,.5,M.gold,x,1,-17.8+i*2.54)}
 const l=box(g,1.4,.8,.9,std('#ff3b30',.4,0,{emissive:'#ff2010',emissiveIntensity:2.2}),-9.5,1.3,3)}
export function drone(){const g=new T.Group(),P={};const a=38.9;
 const mo=[['m4',-a,-a,1],['m2',a,-a,0],['m3',-a,a,0],['m1',a,a,1]];
 TAG='khung';box(g,38,3,58,M.pla,0,1.5,0,1.4);
 for(const [k,x,z,cw] of mo){TAG='khung';const arm=box(g,9,4,50,M.pla,x/2,2,z/2,1.4);arm.rotation.y=Math.atan2(x,z);
  const h=add(g,new T.LatheGeometry([[4.35,-2],[6,-2],[6,6],[4.35,6],[4.35,-2]].map(p=>new T.Vector2(...p)),48),M.pla,x,0,z);
  TAG='dong-co';cyl(g,4.25,20,M.metal,x,4.5,z);{const q=V(x,0,z).normalize();cyl(g,1.7,11,M.pla,x+q.x*6.4,-6.5,z+q.z*6.4,1.3)}cyl(g,1.6,1,M.gold,x,14.8,z);cyl(g,.5,6,M.metal,x,16.5,z);
  TAG='canh';const p=prop(cw);p.position.set(x,18,z);p.rotation.y={m4:.5,m2:-.35,m3:.95,m1:-.9}[k];g.add(p);
  const front=z<0;TAG='vong';add(g,new T.LatheGeometry([[35,13.5],[36.5,13.5],[36.5,22],[35,22],[35,13.5]].map(p=>new T.Vector2(...p)),96),front?M.orange:M.pla,x,0,z);
  for(let i=0;i<3;i++){const t=Math.atan2(x,z)+Math.PI/3+i*2*Math.PI/3;wire(g,[[x+Math.sin(t)*5.4,4,z+Math.cos(t)*5.4],[x+Math.sin(t)*20,8.5,z+Math.cos(t)*20],[x+Math.sin(t)*35.6,14.4,z+Math.cos(t)*35.6]],front?M.orange:M.pla,1.15)}
  // mach MOSFET tren tay don
  TAG='mosfet';const b=new T.Group();box(b,8,1.2,11,M.green,0,0,0,.3);box(b,3,1.2,1.6,M.black,0,1.1,-2);box(b,4,1.6,2.4,M.black,0,1.3,3);box(b,.6,1.65,2.45,M.white,1.6,1.3,3);b.position.set(x*.6,4.7,z*.6);b.rotation.y=Math.atan2(x,z);g.add(b);
  TAG='day';const c=cw?[M.red,M.wblue]:[M.white,M.black],n=V(x,0,z).normalize(),q=V(-n.z,0,n.x);
  c.forEach((mm,i)=>{const o=(i?1:-1)*1.6;wire(g,[[x-n.x*4.5+q.x*o,-11,z-n.z*4.5+q.z*o],[x-n.x*9+q.x*o,-8,z-n.z*9+q.z*o],[x-n.x*10.5+q.x*o*2.2,1,z-n.z*10.5+q.z*o*2.2],[x*.68+q.x*o*1.7,5.6,z*.68+q.z*o*1.7]],mm)});
  wire(g,[[x*.5+q.x*1.5,5.4,z*.5+q.z*1.5],[x*.42,9,z*.42],[Math.sign(x)*12.7,11.5,z*.33]],M.yellow,.5);
  P[k]=V(x,22,z);P[k+'m']=V(x-1,11,z+4.2);P[k+'f']=V(x*.6,6,z*.6);}
 TAG='mpu6050';box(g,14,1.5,18,M.yellow,0,3.8,-9);box(g,16,1.4,21,M.blue,0,5.3,-9,.3);box(g,4,1,4,M.black,0,6.4,-9);
 TAG='tang-ap';box(g,11,1.2,20,M.green,0,3.8,16,.3);box(g,6,3,6,M.dark,0,5.8,18);
 TAG='khung';for(const x of[-11,11])for(const z of[-25,25])cyl(g,1.8,10,M.white,x,8,z*.9);
 TAG='esp32';const e=new T.Group();esp(e);e.position.set(0,14,0);g.add(e);
 TAG='tang-ap';const cap=cyl(g,3.6,9,M.dark,17.8,11,6);cyl(g,3.5,.3,M.metal,17.8,15.6,6);
 TAG='pin';box(g,27,8,50,M.bat,0,-4.6,2,1.6);const st=box(g,42,12.6,9,M.black,0,-2.4,2,1);st.scale.x=.72;
 wire(g,[[4,-4,27],[6,-3,34],[10,2,34],[13,6,29],[12,5,24]],M.red,.9);wire(g,[[-2,-4,27],[1,-3,36],[7,3,36],[10,7,30],[9,5,24]],M.black,.9);box(g,8,4.6,7,M.white,7,1,34.5,.6);
 Object.assign(P,{esp:V(0,18.5,-12),mpu:V(-7,6,-17),bat:V(9,-5,27),cap:V(17.8,15.6,6),guard:V(-a-30,22,-a+18),boost:V(5,6,24)});g.userData=P;return g}
export function ctrl(){const g=new T.Group(),P={};const W=172,H=34,L=104;
 const shell=box(g,W,H-5,L,M.dark,0,(H-5)/2,0,9);box(g,W,9,L,M.pla,0,H-4.5,0,4.4);
 for(const x of[-78,78])for(const z of[-44,44]){cyl(g,2.7,.6,M.metal,x,H+.1,z);box(g,3.6,.3,.7,M.dark,x,H+.5,z)}
 for(const [k,x] of [['jl',-52],['jr',52]]){const z=8;cyl(g,18,1.4,M.dark,x,H+.5,z);add(g,new T.TorusGeometry(18,.9,16,64),M.metal,x,H+.6,z).rotation.x=Math.PI/2;
  const s=new T.Group();add(s,new T.SphereGeometry(13,48,24,0,7,0,1.45),M.black,0,-7,0);cyl(s,3.4,12,M.black,0,9,0);add(s,new T.LatheGeometry([[0,16.4],[6,16.9],[9.6,18.3],[10.6,17.6],[10.9,15.5],[10,13.6],[3,13],[0,13]].map(p=>new T.Vector2(...p)),64),M.black,0,0,0);s.position.set(x,H,z);if(k=='jl')s.rotation.x=0;g.add(s);P[k]=V(x,H+18,z)}
 const sw=(x,z,n,up,mat)=>{cyl(g,6,1.2,M.metal,x,H+.5,z);const nut=add(g,new T.CylinderGeometry(4.8,4.8,2.4,6),M.metal,x,H+1.8,z);cyl(g,3.1,6,M.metal,x,H+4,z);const l=new T.Group();add(l,new T.CylinderGeometry(2.1,1.3,15,24),mat,0,7.5,0);add(l,new T.SphereGeometry(2.1,24,16),mat,0,15,0);l.position.set(x,H+6,z);l.rotation.x=up?-.42:.42;g.add(l);P[n]=V(x,H+19,z+(up?-6:6))};
 sw(0,-38,'lock',false,M.red);sw(52,-38,'pwr',true,M.metal);
 // cua so nhin thay ESP32
 box(g,40,.8,62,M.black,0,H-.1,16,.3);const e=new T.Group();esp(e);e.position.set(0,H+1.6,16);g.add(e);
 const glass=add(g,new RoundedBoxGeometry(42,1.6,64,4,.7),new T.MeshPhysicalMaterial({color:'#ffffff',roughness:.04,transmission:1,thickness:.6,ior:1.3,transparent:true,opacity:.35}),0,H+7.2,16);glass.castShadow=false;
 for(const x of[-18.4,18.4])for(const z of[-12.5,44.5]){cyl(g,1.6,7,M.metal,x,H+3.4,z);cyl(g,2.4,1,M.metal,x,H+8.4,z)}
 const L2=(t,x,z,w,h,o)=>{const m=label(t,w,h,o);m.position.set(x,H+.15,z);g.add(m)};
 L2('▲ GA',-52,-24,30,6);L2('◀ XOAY ▶',-52,35,40,6);L2('▲ TIẾN',52,-24,30,6);L2('◀ TRÁI   PHẢI ▶',52,35,46,6);
 L2('KHÓA',-17,-38,20,6,{fg:'#c81e1e',wt:800,s:4.2});L2('NGUỒN',32,-38,24,6,{s:3.6});
 Object.assign(P,{esp:V(0,H+8,24),box:V(-78,H-8,52),bat:V(60,12,52)});g.userData=P;return g}
export async function shot(o){await document.fonts.load('600 40px Inter');await document.fonts.load('800 40px Inter');
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(2);r.setSize(innerWidth,innerHeight);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.0;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;document.body.prepend(r.domElement);
 const s=new T.Scene();s.background=new T.Color('#e4e7ea');s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.55;
 const fl=new T.Mesh(new T.PlaneGeometry(4000,4000),std('#dfe3e7',.85));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;s.add(fl);s.fog=new T.Fog('#e4e7ea',600,1800);
 const k=new T.DirectionalLight('#fff4e6',2.6);k.position.set(-180,330,160);k.castShadow=true;k.shadow.mapSize.set(4096,4096);Object.assign(k.shadow.camera,{left:-260,right:260,top:260,bottom:-260,far:900});k.shadow.radius=5;k.shadow.bias=-.0004;k.shadow.normalBias=.4;s.add(k);
 const pts=[];const put=(g,x,y,z,ry)=>{g.position.set(x,y,z);g.rotation.y=ry;s.add(g);g.updateMatrixWorld(true);return g};
 if(o.drone){const d=put(drone(),...o.drone);(o.ld||[]).forEach(l=>pts.push([d.localToWorld(d.userData[l[0]].clone()),...l.slice(1)]))}
 if(o.ctrl){const c=put(ctrl(),...o.ctrl);(o.lc||[]).forEach(l=>pts.push([c.localToWorld(c.userData[l[0]].clone()),...l.slice(1)]))}
 const cam=new T.PerspectiveCamera(o.fov||28,innerWidth/innerHeight,1,4000);cam.position.set(...o.cam);cam.lookAt(...o.look);cam.updateMatrixWorld();r.render(s,cam);
 const svg=document.querySelector('svg');for(const [p,t,sub,x,y] of pts){const q=p.project(cam),X=(q.x+1)/2*innerWidth,Y=(1-q.y)/2*innerHeight;const right=x>innerWidth/2,ex=right?x-10:x+10;
  svg.insertAdjacentHTML('beforeend',`<line x1="${X}" y1="${Y}" x2="${ex}" y2="${y}" stroke="#fff" stroke-width="4" stroke-opacity=".7"/><line x1="${X}" y1="${Y}" x2="${ex}" y2="${y}" stroke="#1b2733" stroke-width="1.5"/><circle cx="${X}" cy="${Y}" r="5" fill="#1b2733" stroke="#fff" stroke-width="2"/>`);
  const e=document.createElement('div');e.className='l';e.innerHTML=`<b>${t}</b><span>${sub}</span>`;e.style.cssText=`top:${y}px;${right?`left:${x-10}px`:`right:${innerWidth-x-10}px;text-align:right`}`;document.body.append(e)}
 window.done=1}

export {M,std,add,box,cyl,wire};
const OFF={canh:[0,46,0],vong:[0,28,0],esp32:[0,34,0],mpu6050:[0,16,0],'tang-ap':[0,10,22],pin:[0,-30,0],mosfet:[0,10,0],day:[0,4,0],'dong-co':[0,0,0],khung:[0,0,0]};
export function prep(d,o){const list=[];d.traverse(m=>{if(m.isMesh)list.push(m)});
 for(const m of list){const t=m.userData.tag;
  if(o.ghost&&o.ghost.includes(t)){m.material=new T.MeshBasicMaterial({color:'#2f7bf6',transparent:true,opacity:.35,depthWrite:false});m.castShadow=false;continue}
  if(o.hide&&o.hide.includes(t)){m.visible=false;continue}
  if(o.explode&&OFF[t]){const v=OFF[t];m.position.x+=v[0]*o.explode;m.position.y+=v[1]*o.explode;m.position.z+=v[2]*o.explode}
  if(o.hl&&t!==o.hl){m.material=m.material.clone();m.material.transparent=true;m.material.opacity=.3;m.material.depthWrite=false;m.castShadow=false}
  if(o.hl&&t===o.hl){m.material=m.material.clone();if(m.material.emissive){m.material.emissive=new T.Color('#2a6cf0');m.material.emissiveIntensity=.18}}
  if(o.ghost&&o.ghost.includes(t)){m.visible=true;m.material=new T.MeshBasicMaterial({color:'#2f7bf6',transparent:true,opacity:.28,depthWrite:false});m.castShadow=false}
 }}
export async function view(o){await document.fonts.load('600 40px Inter');
 const r=new T.WebGLRenderer({antialias:true,alpha:!o.field,preserveDrawingBuffer:true});r.setPixelRatio(2);r.setSize(innerWidth,innerHeight);r.toneMapping=T.ACESFilmicToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;document.body.prepend(r.domElement);
 const s=new T.Scene();s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.6;
 const k=new T.DirectionalLight('#fff4e6',2.6);k.castShadow=true;k.shadow.mapSize.set(4096,4096);k.shadow.radius=5;k.shadow.bias=-.0004;k.shadow.normalBias=.4;s.add(k);s.add(k.target);
 const d=drone();
 if(o.spin){d.traverse(m=>{if(m.isMesh&&m.userData.tag==='canh')m.visible=false});for(const n of['m1','m2','m3','m4']){const p=d.userData[n];const disc=add(d,new T.CircleGeometry(32.5,48),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.22,side:2,depthWrite:false}),p.x,p.y-3.5,p.z);disc.rotation.x=-Math.PI/2;disc.castShadow=false;const ring=add(d,new T.RingGeometry(30,32.5,48),new T.MeshBasicMaterial({color:n==='m1'||n==='m4'?'#1f6fe0':'#ff7a1f',transparent:true,opacity:.45,side:2,depthWrite:false}),p.x,p.y-3.4,p.z);ring.rotation.x=-Math.PI/2}}
 prep(d,o);d.position.set(...(o.dpos||[0,12,0]));d.rotation.set(o.drx||0,o.dry||0,o.drz||0);s.add(d);
 if(o.field){s.background=new T.Color('#cfe4f2');s.fog=new T.Fog('#cfe4f2',5000,16000);
  const g=new T.Mesh(new T.PlaneGeometry(30000,30000),std('#7daa55',.95));g.rotation.x=-Math.PI/2;g.receiveShadow=true;s.add(g);
  const grid=new T.GridHelper(12000,12,'#ffffff','#ffffff');grid.material.transparent=true;grid.material.opacity=.18;grid.position.y=1;s.add(grid);
  const sq=1500,lw=40;for(const [x,z,w,h] of [[0,-sq,2*sq+lw,lw],[0,sq,2*sq+lw,lw],[-sq,0,lw,2*sq],[sq,0,lw,2*sq]]){const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({color:'#f6f6f2',roughness:.9}));p.rotation.x=-Math.PI/2;p.position.set(x,2,z);p.receiveShadow=true;s.add(p)}
  const corners=[[-sq,sq,1],[-sq,-sq,1],[sq,-sq,0],[sq,sq,0]];corners.forEach(([x,z,done],i)=>{const c=new T.Group();add(c,new T.ConeGeometry(110,320,32),std(done?'#2fa35a':'#f07a20',.55),0,160,0);add(c,new T.BoxGeometry(260,20,260),std(done?'#2fa35a':'#f07a20',.55),0,10,0);c.position.set(x,0,z);s.add(c)});
  const tree=(x,z,h)=>{const t=new T.Group();add(t,new T.CylinderGeometry(90,120,h*.35,12),std('#7a5a3a',.9),0,h*.175,0);add(t,new T.ConeGeometry(h*.32,h*.75,14),std('#3f7d3a',.9),0,h*.62,0);add(t,new T.ConeGeometry(h*.25,h*.55,14),std('#4a8c42',.9),0,h*.88,0);t.position.set(x,0,z);s.add(t)};
  [[-6200,-8500,2600],[-3600,-9600,3200],[-800,-9200,2800],[2600,-9800,3300],[5400,-8600,2700],[-9400,-5000,3000],[8000,-6500,2900],[-10200,-1500,2600],[9600,-2200,3100],[-1900,-10400,2400]].forEach(a=>tree(...a));
  if(o.trail){const pts=o.trail.map(p=>V(...p));const tube=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),160,7,8),new T.MeshBasicMaterial({color:'#1f9bff',transparent:true,opacity:.55}));s.add(tube)}
  const sh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial());sh.visible=false;
  k.position.set(d.position.x-500,d.position.y+3600,d.position.z+900);k.target.position.copy(d.position);Object.assign(k.shadow.camera,{left:-2200,right:2200,top:2200,bottom:-2200,near:10,far:9000});
 } else {const sh=new T.Mesh(new T.PlaneGeometry(3000,3000),new T.ShadowMaterial({opacity:.16}));sh.rotation.x=-Math.PI/2;sh.receiveShadow=true;s.add(sh);
  k.position.set(-180,330,160);Object.assign(k.shadow.camera,{left:-260,right:260,top:260,bottom:-260,far:900});}
 const cam=new T.PerspectiveCamera(o.fov||28,innerWidth/innerHeight,1,40000);cam.position.set(...o.cam);cam.lookAt(...o.look);cam.updateMatrixWorld();r.render(s,cam);window.done=1}
