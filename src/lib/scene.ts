// @ts-nocheck
/* Imperative three.js room builder, ported from the prototype. One instance per <canvas>. */
import * as THREE from "three";
import { HP, CAT } from "./data";
import { ft } from "./design";

const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const DIM={bed:[6.9,3.4],desk:[3.6,2.0],dresser:[2.6,1.8],fridge:[1.7,1.7]};
let W=11.5,D=16,MIR=1;
function pose(wall,s,depth){
  if(Array.isArray(wall))return{x:wall[0],z:wall[1],th:wall[2]||0,ax:"x"};
  const map={L:"X0+",R:`X${W}-`,C:"Z0+",W:`Z${D}-`};const w=map[wall]||wall,k=w[0],v=parseFloat(w.slice(1)),sg=w.endsWith("+")?1:-1;
  if(k==="X")return{x:v+sg*depth/2,z:s,th:sg>0?Math.PI/2:-Math.PI/2,hs:sg>0?1:-1,ax:"z"};
  return{x:s,z:v+sg*depth/2,th:sg>0?0:Math.PI,hs:sg>0?-1:1,ax:"x"}}
const fpOf=(p,L,Dp)=>p.ax==="z"?[p.x-Dp/2,p.z-L/2,p.x+Dp/2,p.z+L/2]:[p.x-L/2,p.z-Dp/2,p.x+L/2,p.z+Dp/2];

/** Footprints of the BC furniture for the 2D plan and the open-floor stat. */
export function footprints(d){W=d.rt.w;D=d.rt.d;return d.lay.items.map(([type,wall,s])=>{const [L,Dp]=DIM[type];return [type,fpOf(pose(wall,s,Dp),L,Dp)]})}

export function planSvg(d){d.fps=d.fps||footprints(d);MIR=d.mirror?-1:1;const rt=d.rt,s=Math.min(250/rt.w,260/rt.d,15),w=rt.w*s,h=rt.d*s,ox=30,oy=12,X=v=>ox+(MIR<0?rt.w-v:v)*s,Y=v=>oy+v*s;
  const rect=(x0,z0,x1,z1,a)=>{const xa=Math.min(X(x0),X(x1));return `<rect x="${xa}" y="${Y(z0)}" width="${Math.abs(X(x1)-X(x0))}" height="${(z1-z0)*s}" ${a}/>`};
  let g=`<svg viewBox="0 0 ${w+50} ${h+40}" role="img" aria-label="Floor plan ${ft(rt.w)} by ${ft(rt.d)}">`;
  for(const [x0,z0,x1,z1] of rt.blocks)g+=rect(x0,z0,x1,z1,`fill="var(--line)"`);
  for(const [x0,x1,z0,z1] of rt.slopes)g+=rect(x0,z0,x1,z1,`fill="var(--line)" opacity=".5"`);
  for(const f of d.fps)g+=rect(f[1][0],f[1][1],f[1][2],f[1][3],`fill="${f[0]==="bed"?"var(--maroon)":"var(--mute)"}" opacity="${f[0]==="bed"?.28:.18}" rx="2"`);
  g+=`<rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="3"/>`;
  for(const [x0,z0,x1,z1] of rt.parts)g+=`<line x1="${X(x0)}" y1="${Y(z0)}" x2="${X(x1)}" y2="${Y(z1)}" stroke="currentColor" stroke-width="2.5"/>`;
  for(const [x,z,cw,cd] of rt.closets)g+=rect(x,z,x+cw,z+cd,`fill="var(--goldbg)" stroke="var(--gold)"`);
  for(const [a,b] of rt.doors){const xa=Math.min(X(a),X(b)),r=(b-a)*s;g+=`<rect x="${xa}" y="${oy-2}" width="${r}" height="5" fill="var(--panel)"/><path d="M${xa} ${oy} a${r} ${r} 0 0 1 ${r} ${r}" fill="none" stroke="var(--mute)"/>`}
  for(const wn of rt.windows){if(wn.wall==="W")g+=`<rect x="${Math.min(X(wn.c-wn.w/2),X(wn.c+wn.w/2))}" y="${oy+h-2.5}" width="${wn.w*s}" height="5" fill="#7fb3d9"/>`;
    else{const xr=(wn.wall==="R")===(MIR>0)?ox+w-2.5:ox-2.5;g+=`<rect x="${xr}" y="${Y(wn.c-wn.w/2)}" width="5" height="${wn.w*s}" fill="#7fb3d9"/>`}}
  g+=`<text x="${ox+w/2}" y="${oy+h+26}" text-anchor="middle">${ft(rt.w)} along the hall</text><text transform="translate(${ox-12} ${oy+h/2}) rotate(-90)" text-anchor="middle">${ft(rt.d)} to window</text></svg>`;
  return g}



export function createScene(cv,fig){
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
R.setPixelRatio(Math.min(devicePixelRatio,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,.1,300);
scene.add(new THREE.HemisphereLight(0xfff6ea,0x6d5c4c,1.9));
scene.add(new THREE.AmbientLight(0xffffff,.35));
const sun=new THREE.DirectionalLight(0xfff0d8,2.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;
Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:90});scene.add(sun);scene.add(sun.target);
const bulb=new THREE.PointLight(0xffe2b8,1.1,40,0);scene.add(bulb);
let room=new THREE.Group();scene.add(room);
let groups={},walls={},winParts={},FP=[];
const lin=c=>new THREE.Color(c);
const mats={};
function M(c,o={}){const k=c+JSON.stringify(o,(k,v)=>v&&v.isTexture?v.uuid:v);if(mats[k])return mats[k];
  const p={color:lin(c),roughness:.82,metalness:0,...o};if(o.emissive)p.emissive=lin(o.emissive);if(o.map)p.color=lin(c);
  return mats[k]=new THREE.MeshStandardMaterial(p)}
// textures
const texC={};
function tex(key,size,draw){if(texC[key])return texC[key];const c=document.createElement("canvas");c.width=c.height=size;const g=c.getContext("2d");draw(g,size);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=R.capabilities.getMaxAnisotropy();return texC[key]=t}
function rep(t,x,y){const k=t.uuid+x.toFixed(2)+y.toFixed(2);if(texC[k])return texC[k];const c=t.clone();c.needsUpdate=true;c.repeat.set(x,y);return texC[k]=c}
let seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const shade=(hex,a)=>{const c=new THREE.Color(hex);c.offsetHSL(0,0,a);return "#"+c.getHexString()};
function floorTex(kind,fc){return tex("floor"+kind+fc,512,(g,s)=>{seed=11;
  if(kind==="oak"){const n=14,h=s/n;for(let r=0;r<n;r++){let x=-rnd()*s;while(x<s){const L=s*(.45+rnd()*.6);g.fillStyle=shade(fc,(rnd()-.5)*.09);g.fillRect(x,r*h,L,h);
      g.strokeStyle="rgba(60,35,15,.12)";for(let k=0;k<5;k++){g.beginPath();const y=r*h+rnd()*h;g.moveTo(x,y);g.bezierCurveTo(x+L*.3,y+(rnd()-.5)*5,x+L*.7,y+(rnd()-.5)*5,x+L,y);g.stroke()}
      g.fillStyle="rgba(40,22,10,.35)";g.fillRect(x,r*h,1.5,h);x+=L}g.fillStyle="rgba(40,22,10,.3)";g.fillRect(0,r*h,s,1.2)}}
  else if(kind==="tile"){const n=2,t=s/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){g.fillStyle=shade(fc,(rnd()-.5)*.04);g.fillRect(i*t,j*t,t,t);
      for(let k=0;k<900;k++){g.fillStyle=`rgba(${rnd()<.5?"90,80,70":"255,255,255"},${.08+rnd()*.12})`;g.fillRect(i*t+rnd()*t,j*t+rnd()*t,1.6,1.6)}
      g.strokeStyle="rgba(80,70,60,.28)";g.lineWidth=2;g.strokeRect(i*t+1,j*t+1,t-2,t-2)}}
  else{g.fillStyle=fc;g.fillRect(0,0,s,s);for(let k=0;k<26000;k++){g.fillStyle=`rgba(${rnd()<.5?"40,40,40":"255,255,255"},${rnd()*.1})`;g.fillRect(rnd()*s,rnd()*s,1.5,1.5)}}})}
function wallTex(c){return tex("wall"+c,256,(g,s)=>{seed=5;g.fillStyle=c;g.fillRect(0,0,s,s);for(let k=0;k<5000;k++){g.fillStyle=`rgba(${rnd()<.5?"0,0,0":"255,255,255"},${rnd()*.035})`;g.fillRect(rnd()*s,rnd()*s,2,2)}})}
const PAT={"duv-knit":"knit","duv-linen":"solid","duv-stripe":"stripe","duv-ging":"ging","duv-tuft":"tuft","duv-plaid":"plaid","duv-team":"band","duv-basic":"solid"};
function fabTex(kind,a,b){return tex("fab"+kind+a+b,256,(g,s)=>{seed=3;g.fillStyle=a;g.fillRect(0,0,s,s);
  if(kind==="knit"){for(let x=0;x<s;x+=32)for(let y=0;y<s;y+=24){g.strokeStyle=shade(a,-.08);g.lineWidth=6;g.beginPath();g.moveTo(x+8,y);g.quadraticCurveTo(x+24,y+12,x+8,y+24);g.stroke();g.beginPath();g.moveTo(x+24,y);g.quadraticCurveTo(x+8,y+12,x+24,y+24);g.stroke();g.strokeStyle=shade(a,.06);g.lineWidth=2;g.stroke()}}
  else if(kind==="stripe"){for(let x=0;x<s;x+=32){g.fillStyle=b;g.globalAlpha=.75;g.fillRect(x,0,10,s);g.globalAlpha=1}}
  else if(kind==="band"){g.fillStyle=b;g.fillRect(0,s*.42,s,s*.16);g.fillStyle="#fff";g.globalAlpha=.6;g.fillRect(0,s*.4,s,4);g.fillRect(0,s*.58,s,4);g.globalAlpha=1}
  else if(kind==="ging"){g.globalAlpha=.45;g.fillStyle=b;for(let x=0;x<s;x+=32)g.fillRect(x,0,16,s);for(let y=0;y<s;y+=32)g.fillRect(0,y,s,16);g.globalAlpha=1}
  else if(kind==="plaid"){g.globalAlpha=.55;g.fillStyle=b;g.fillRect(0,40,s,36);g.fillRect(40,0,36,s);g.fillRect(0,170,s,12);g.fillRect(170,0,12,s);g.fillStyle="#c9a96a";g.globalAlpha=.6;g.fillRect(0,120,s,4);g.fillRect(120,0,4,s);g.globalAlpha=1}
  else if(kind==="tuft"){g.fillStyle=shade(a,-.07);for(let x=0;x<s;x+=21)for(let y=(x/21%2)*10;y<s;y+=21){g.beginPath();g.arc(x+5,y+5,3.2,0,7);g.fill()}}
  for(let k=0;k<3000;k++){g.fillStyle=`rgba(${rnd()<.5?"0,0,0":"255,255,255"},${rnd()*.06})`;g.fillRect(rnd()*s,rnd()*s,1.5,1.5)}})}
function rugTex(id,a,b){return tex("rug"+id+a+b,512,(g,s)=>{seed=9;g.fillStyle=a;g.fillRect(0,0,s,s);
  if(id==="rug-shag"){for(let k=0;k<30000;k++){g.strokeStyle=`rgba(${rnd()<.5?"0,0,0":"255,255,255"},${rnd()*.12})`;const x=rnd()*s,y=rnd()*s;g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-.5)*8,y+(rnd()-.5)*8);g.stroke()}}
  else if(id==="rug-jute"){for(let y=0;y<s;y+=8)for(let x=(y/8%2)*8;x<s;x+=16){g.fillStyle=shade(a,(rnd()-.5)*.1);g.fillRect(x,y,14,7)}g.strokeStyle=shade(a,-.18);g.lineWidth=14;g.strokeRect(24,24,s-48,s-48)}
  else if(id==="rug-vint"){g.strokeStyle=b;g.lineWidth=20;g.strokeRect(30,30,s-60,s-60);g.lineWidth=5;g.strokeStyle="#d7b98a";g.strokeRect(62,62,s-124,s-124);g.fillStyle=b;g.beginPath();g.ellipse(s/2,s/2,90,140,0,0,7);g.fill();g.fillStyle="#d7b98a";g.beginPath();g.ellipse(s/2,s/2,40,70,0,0,7);g.fill();
    for(let k=0;k<12000;k++){g.fillStyle=`rgba(255,255,255,${rnd()*.08})`;g.fillRect(rnd()*s,rnd()*s,2,2)}}
  else{for(let y=40;y<s-40;y+=64){g.fillStyle=b;g.globalAlpha=.8;g.fillRect(30,y,s-60,18);g.globalAlpha=1}for(let k=0;k<8000;k++){g.fillStyle=`rgba(0,0,0,${rnd()*.05})`;g.fillRect(rnd()*s,rnd()*s,2,2)}}})}
function artTex(k,a,b){return tex("art"+k+a+b,256,(g,s)=>{seed=20+k;g.fillStyle="#f7f3ec";g.fillRect(0,0,s,s);
  if(k%3===0){g.fillStyle=a;g.beginPath();g.arc(s*.4,s*.55,s*.28,0,7);g.fill();g.fillStyle=b;g.fillRect(s*.5,s*.15,s*.3,s*.5)}
  else if(k%3===1){g.strokeStyle=a;g.lineWidth=14;for(let i=0;i<4;i++){g.beginPath();g.arc(s/2,s,s*(.25+i*.18),Math.PI,0);g.stroke();g.strokeStyle=i%2?a:b}}
  else{g.fillStyle=b;g.fillRect(0,s*.62,s,s*.38);g.fillStyle=a;g.beginPath();g.moveTo(0,s*.62);g.lineTo(s*.35,s*.3);g.lineTo(s*.6,s*.5);g.lineTo(s*.8,s*.25);g.lineTo(s,s*.62);g.fill()}})}
// geometry helpers (local coordinates; caller positions groups)
function rshape(w,d,r){const s=new THREE.Shape(),x=-w/2,y=-d/2;r=Math.min(r,w/2,d/2);s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s}
const geoC={};
function rgeo(w,h,d,r){const k=[w,h,d,r].map(v=>v.toFixed(2)).join();if(geoC[k])return geoC[k];const b=Math.min(r,h/2-.01);
  const g=new THREE.ExtrudeGeometry(rshape(w-2*b,d-2*b,r),{depth:Math.max(h-2*b,.01),bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:5});
  g.rotateX(-Math.PI/2);g.translate(0,b,0);g.computeBoundingBox();const bb=g.boundingBox;g.translate(0,-bb.min.y,0);
  // planar UVs from top view
  const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+w/2)/w,(p.getZ(i)+d/2)/d);uv.needsUpdate=true;return geoC[k]=g}
function bx(g,w,h,d,c,x,y,z,o){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),typeof c==="string"?M(c,o):c);m.position.set(x,y+h/2,z);m.castShadow=m.receiveShadow=true;g.add(m);return m}
function rb(g,w,h,d,r,c,x,y,z,o){const m=new THREE.Mesh(rgeo(w,h,d,r),typeof c==="string"?M(c,o):c);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m}
function cy(g,r1,r2,h,c,x,y,z,o,seg=24){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg),typeof c==="string"?M(c,o):c);m.position.set(x,y+h/2,z);m.castShadow=m.receiveShadow=true;g.add(m);return m}
const reg=(key,obj)=>{obj.userData.key=key;(groups[key]=groups[key]||[]).push(obj);return obj};

/* furniture builders: length along local x, depth along z, back at -z */
const DIM={bed:[6.9,3.4],desk:[3.6,2.0],dresser:[2.6,1.8],fridge:[1.7,1.7]};
function makeBed(hp,lift){const g=new THREE.Group(),w=hp.wood,y0=lift?.55:0;
  for(const [x,z] of [[-3.3,-1.55],[3.3,-1.55],[-3.3,1.55],[3.3,1.55]])bx(g,.22,1.3,.22,w,x,y0,z);
  bx(g,6.8,.35,.12,w,0,y0+.75,-1.6);bx(g,6.8,.35,.12,w,0,y0+.75,1.6);
  rb(g,.18,2.6,3.4,.05,w,-3.36,y0+.6,0);rb(g,.18,1.7,3.4,.05,w,3.36,y0+.6,0);
  rb(g,6.5,.55,3.15,.18,"#2f4a6b",0,y0+1.1,0,{roughness:.55});
  if(lift)for(const [x,z] of [[-3.3,-1.55],[3.3,-1.55],[-3.3,1.55],[3.3,1.55]])cy(g,.22,.3,.55,"#e9e9ea",x,0,z);
  return g}
function makeDesk(hp){const g=new THREE.Group(),w=hp.wood;
  rb(g,3.6,.13,2,.04,w,0,2.35,0);bx(g,.12,2.35,1.85,w,-1.7,0,0);
  bx(g,1.3,2.35,1.85,w,1.1,0,0);for(let k=0;k<3;k++){bx(g,1.2,.66,.04,shade(w,-.05),1.1,.15+k*.72,.94);cy(g,.04,.04,.05,"#c8b48a",1.1,.45+k*.72,.97).rotation.x=Math.PI/2}
  bx(g,2.1,.5,.06,shade(w,-.08),-.5,1.6,-.9);
  // props: laptop + mug
  rb(g,1.05,.06,.72,.03,"#9aa0a6",-.35,2.48,.35,{metalness:.4,roughness:.35});cy(g,.13,.12,.3,"#ffffff",.75,2.48,.2);
  return g}
function makeChair(hp){const g=new THREE.Group(),w=shade(hp.wood,-.04);
  rb(g,1.45,.14,1.4,.05,w,0,1.45,0);rb(g,1.45,1.15,.12,.04,w,0,1.85,.62);
  for(const [x,z] of [[-.6,-.58],[.6,-.58],[-.6,.58],[.6,.58]])bx(g,.11,1.45,.11,w,x,0,z);
  return g}
function makeDresser(hp){const g=new THREE.Group(),w=hp.wood;
  rb(g,2.6,2.55,1.8,.04,w,0,0,0);for(let k=0;k<3;k++){bx(g,2.4,.72,.04,shade(w,-.05),0,.18+k*.79,.9);cy(g,.05,.05,.06,"#c8b48a",-.6,.52+k*.79,.93).rotation.x=Math.PI/2;cy(g,.05,.05,.06,"#c8b48a",.6,.52+k*.79,.93).rotation.x=Math.PI/2}
  return g}
// wall-relative placement
function pose(wall,s,depth){
  if(Array.isArray(wall))return{x:wall[0],z:wall[1],th:wall[2]||0,ax:"x"};
  const map={L:"X0+",R:`X${W}-`,C:"Z0+",W:`Z${D}-`};const w=map[wall]||wall,k=w[0],v=parseFloat(w.slice(1)),sg=w.endsWith("+")?1:-1;
  if(k==="X")return{x:v+sg*depth/2,z:s,th:sg>0?Math.PI/2:-Math.PI/2,hs:sg>0?1:-1,ax:"z"};
  return{x:s,z:v+sg*depth/2,th:sg>0?0:Math.PI,hs:sg>0?-1:1,ax:"x"}}
function put(obj,p,h){obj.position.set(p.x,0,p.z);obj.rotation.y=p.th;if(h&&p.hs&&h!==p.hs)obj.scale.x=-1;room.add(obj);return obj}
const fpOf=(p,L,Dp)=>p.ax==="z"?[p.x-Dp/2,p.z-L/2,p.x+Dp/2,p.z+L/2]:[p.x-L/2,p.z-Dp/2,p.x+L/2,p.z+Dp/2];
const hit=(a,b)=>a[0]<b[2]-.05&&a[2]>b[0]+.05&&a[1]<b[3]-.05&&a[3]>b[1]+.05;
const free=r=>r[0]>=0&&r[1]>=0&&r[2]<=W&&r[3]<=D&&!FP.some(f=>hit(f,r));
const local=(obj,x,y,z)=>{obj.updateWorldMatrix(true,false);return obj.localToWorld(new THREE.Vector3(x,y,z))};

function build(d,hall){
  scene.remove(room);room=new THREE.Group();scene.add(room);groups={};walls={};winParts={C:[],W:[],L:[],R:[]};FP=[];
  const rt=d.rt,hp=HP[hall]||HP.williams,pal=d.pal,has=id=>d.ids.includes(id),slot=t=>d.ids.find(x=>CAT[x].slot===t);
  W=rt.w;D=rt.d;MIR=d.mirror?-1:1;const H=8.5,TH=.35;
  // floor
  const ft2=floorTex(hp.floor,hp.fc),fm=new THREE.MeshStandardMaterial({map:rep(ft2,W/(hp.floor==="oak"?3.2:2),D/(hp.floor==="oak"?3.2:2)),roughness:hp.floor==="oak"?.5:hp.floor==="tile"?.35:.95});
  const fl=new THREE.Mesh(new THREE.BoxGeometry(W,.12,D),fm);fl.position.set(W/2,-.06,D/2);fl.receiveShadow=true;room.add(fl);
  // walls with baseboards
  const wm=new THREE.MeshStandardMaterial({map:wallTex(hp.wall),color:0xffffff,roughness:.95});
  const mkWall=(key,w,dd,x,z,nx,nz)=>{const g=new THREE.Group();const m=bx(g,w,H,dd,wm,x,0,z);
    const bw=nx?TH:w,bd=nz?TH:dd;bx(g,nx?.06:w,.42,nz?.06:dd,hp.trim,x+nx*(dd/2+.03),0,z+nz*(TH/2+.03));
    g.userData.n=new THREE.Vector3(nx,0,nz);g.userData.c=new THREE.Vector3(x,4,z);room.add(g);walls[key]=g};
  mkWall("C",W+2*TH,TH,W/2,-TH/2,0,1);mkWall("W",W+2*TH,TH,W/2,D+TH/2,0,-1);mkWall("L",TH,D,-TH/2,D/2,1,0);mkWall("R",TH,D,W+TH/2,D/2,-1,0);
  for(const [x0,z0,x1,z1] of rt.parts){const g=new THREE.Group();room.add(g);
    if(x0===x1){bx(g,.3,H,z1-z0,wm,x0,0,(z0+z1)/2);bx(g,.42,.42,z1-z0,hp.trim,x0,0,(z0+z1)/2);FP.push([x0-.15,z0,x0+.15,z1])}
    else{bx(g,x1-x0,H,.3,wm,(x0+x1)/2,0,z0);FP.push([x0,z0-.15,x1,z0+.15])}}
  const side=(z0,z1)=>z1>=D-.01?"W":z0<=.01?"C":null;
  for(const [x0,z0,x1,z1,h] of rt.blocks){const g=new THREE.Group(),cap=new THREE.Group();room.add(g);room.add(cap);bx(g,x1-x0,h,z1-z0,wm,(x0+x1)/2,0,(z0+z1)/2);bx(cap,x1-x0,.5,z1-z0,"#d9d3ca",(x0+x1)/2,0,(z0+z1)/2);const sd=side(z0,z1);if(sd)winParts[sd].push(g);FP.push([x0,z0,x1,z1])}
  for(const [x0,x1,z0,z1] of rt.slopes){const g=new THREE.Group();room.add(g);const len=Math.hypot(z1-z0,H-5),m=bx(g,x1-x0,.2,len,wm,(x0+x1)/2,0,0);
    m.position.set((x0+x1)/2,(H+5)/2,(z0+z1)/2);m.rotation.x=Math.atan2(H-5,z1-z0);winParts.W.push(g)}
  // closets / wardrobes
  for(const [x,z,w,dd,kind] of rt.closets){const g=reg("closet",new THREE.Group()),wd=kind==="w"||hp.closet==="wardrobe";room.add(g);
    if(wd){rb(g,w,6.6,dd,.05,hp.wood,x+w/2,0,z+dd/2);bx(g,w+.15,.2,dd+.1,shade(hp.wood,-.06),x+w/2,6.6,z+dd/2);bx(g,.04,5.6,.04,shade(hp.wood,-.15),x+w/2,.6,z+dd+.01)}
    else{bx(g,w,7.6,dd,hp.trim,x+w/2,0,z+dd/2);bx(g,w-.3,6.9,.05,shade(hp.wood,.02),x+w/2,.2,z+dd+.01);bx(g,.03,6.9,.06,shade(hp.wood,-.2),x+w/2,.2,z+dd+.02);
      for(const s of [-1,1])cy(g,.04,.04,.4,"#b9b9b9",x+w/2+s*.25,3.4,z+dd+.08,{metalness:.7,roughness:.3})}
    FP.push([x,z,x+w,z+dd])}
  // doors
  for(const [a,b] of rt.doors){const g=new THREE.Group();room.add(g);const c=(a+b)/2;
    bx(g,b-a+.5,7.3,.08,hp.trim,c,0,.04);bx(g,b-a,7,.1,shade(hp.wood,-.12),c,0,.1);for(const yy of [1.2,4.2])bx(g,b-a-.6,2.3,.04,shade(hp.wood,-.06),c,yy,.16);
    cy(g,.07,.07,.25,"#c9b27c",a+.35,3.3,.25,{metalness:.8,roughness:.25}).rotation.x=Math.PI/2;FP.push([a,0,b,2.9])}
  // windows (+ heating under them)
  for(const wn of rt.windows){const g=new THREE.Group();room.add(g);const tall=hp.win==="tall",sill=tall?2.6:3,wh=tall?5.4:4.4,ww=wn.w;
    const gl=M("#cfe6f5",{emissive:"#bfdcf2",emissiveIntensity:.55,roughness:.1});
    bx(g,ww,wh,.06,gl,0,sill,0);bx(g,ww+.4,.22,.55,hp.trim,0,sill-.2,.25);
    for(const yy of [sill-.05,sill+wh-.1])bx(g,ww+.3,.15,.12,hp.trim,0,yy,.05);for(const xx of [-ww/2-.08,ww/2+.08])bx(g,.16,wh+.1,.12,hp.trim,xx,sill,.05);
    bx(g,ww,.12,.1,hp.trim,0,sill+wh/2,.05);if(tall)bx(g,.08,wh,.08,hp.trim,0,sill,.05);
    if(hp.heat==="rad"){for(let k=0;k<12;k++)rb(g,.16,2.1,.55,.06,"#d9d6cf",-ww/2+.5+k*(ww-1)/11,.15,.45,{metalness:.3,roughness:.5});bx(g,ww-.6,.1,.6,"#cfcbc3",0,2.2,.45)}
    else bx(g,ww+1,.75,.35,"#efede8",0,.2,.22);
    if(wn.wall==="W"){g.position.set(wn.c,0,D);g.rotation.y=Math.PI}else if(wn.wall==="R"){g.position.set(W,0,wn.c);g.rotation.y=-Math.PI/2}else{g.position.set(0,0,wn.c);g.rotation.y=Math.PI/2}
    winParts[wn.wall].push(g);
    const fpw=wn.wall==="W"?[wn.c-ww/2,D-.8,wn.c+ww/2,D]:wn.wall==="R"?[W-.8,wn.c-ww/2,W,wn.c+ww/2]:[0,wn.c-ww/2,.8,wn.c+ww/2];if(hp.heat==="rad")FP.push(fpw)}
  // residents' BC furniture + personal items
  const deskOf={},bedOf={};
  for(const [type,wall,s,r,o={}] of d.lay.items){const [L,Dp]=DIM[type],p=pose(wall,s,Dp);
    if(type==="bed"){const lift=has("risers"),g=put(reg("bcbed",makeBed(hp,lift)),p,o.h);bedOf[r]={g,o,lift};FP.push(fpOf(p,L,Dp))}
    if(type==="desk"){const g=put(reg("bcdesk",makeDesk(hp)),p);deskOf[r]=g;FP.push(fpOf(p,L,Dp));
      const ch=reg("bcdesk",makeChair(hp)),cp=local(g,.2,0,1.25);ch.position.set(cp.x,0,cp.z);ch.rotation.y=p.th+.18;room.add(ch)}
    if(type==="dresser"){const g=put(reg("bcdresser",makeDresser(hp)),p);FP.push(fpOf(p,L,Dp));
      // props: books + photo
      [["#7b3b2e",.24],["#2f4a6b",.2],["#c9a54f",.26]].forEach(([c,t],k)=>bx(g,.16,.8,.6,c,-1+k*.18,2.55,-.3));bx(g,.5,.62,.06,"#222",.6,2.55,-.5)}}
  const lift=has("risers")?.55:0;
  for(let i=0;i<d.n;i++){const b=bedOf[i];if(!b)continue;const g=b.g,y0=lift;
    const bed=slot("bed");
    if(bed){const grp=reg(bed+"#"+i,new THREE.Group());g.add(grp);const pat=PAT[bed]||"solid",m=new THREE.MeshStandardMaterial({map:rep(fabTex(pat,pal.bedding,pal.accent),2.2,1.2),roughness:.95});
      rb(grp,5.4,.42,3.6,.2,m,.65,y0+1.62,0);rb(grp,5.3,1.05,.12,.06,m,.7,y0+.75,1.72);rb(grp,5.3,1.05,.12,.06,m,.7,y0+.75,-1.72);rb(grp,.12,1.05,3.6,.06,m,3.33,y0+.75,0);
      rb(grp,1.2,.38,2.9,.18,M(shade(pal.bedding,.05)),-2.15,y0+1.75,0);
      for(const z of [-.75,.75])rb(grp,.95,.42,1.35,.2,"#fbfaf7",-2.75,y0+1.65,z)}
    if(has("topper")){const grp=reg("topper#"+i,new THREE.Group());g.add(grp);rb(grp,6.45,.2,3.12,.08,"#fffdf6",0,y0+1.63,0)}
    if(has("pillows")){const grp=reg("pillows#"+i,new THREE.Group());g.add(grp);const p1=rb(grp,.45,1.05,1.05,.2,pal.accent,-2.35,y0+1.95,-.55);p1.rotation.z=-.25;const p2=rb(grp,.45,.95,.95,.2,pal.art,-2.3,y0+1.95,.55);p2.rotation.z=-.2}
    if(has("risers"))reg("risers#"+i,g);
    if(has("ubed")){const grp=reg("ubed#"+i,new THREE.Group());g.add(grp);const cm=M("#dfe3e8",{transparent:true,opacity:.8,roughness:.3}),h=lift?1.0:.6;
      for(const x of [-1.6,1.4]){rb(grp,2.6,h,2.4,.06,cm,x,.05,.3);bx(grp,2.7,.08,2.5,"#9fb3c8",x,h+.02,.3)}}
    const wl=slot("wall");
    if(wl){const grp=reg(wl+"#"+i,new THREE.Group());const host=b.o.noArt&&deskOf[i]?deskOf[i]:g,onDesk=host!==g;host.add(grp);
      const zW=onDesk?-1.0+.06:-1.7+.06,y=onDesk?4.3:4.4;
      if(wl==="art"){[[-1.6,.6,1.3,1.7,0],[0,.75,1.7,1.25,1],[1.45,.45,1.1,1.45,2],[-.2,2.15,1.1,.85,0],[1.25,2.1,.85,.85,1]].forEach(([x,yy,w,h,k])=>{if(onDesk&&Math.abs(x)>1.4)return;
        bx(grp,w,h,.06,"#1e1e1e",x,y+yy,zW);const pm=new THREE.MeshStandardMaterial({map:artTex(k,pal.accent,pal.art),roughness:.6});const m=new THREE.Mesh(new THREE.PlaneGeometry(w-.2,h-.2),pm);m.position.set(x,y+yy+h/2,zW+.035);grp.add(m)})}
      else if(wl==="tapestry"){bx(grp,.08,.08,4,"#a07a52",0,y+3.3,zW).rotation.y=Math.PI/2;const tm=new THREE.MeshStandardMaterial({map:fabTex("tuft","#efe4cf","#000"),roughness:1});
        const m=new THREE.Mesh(new THREE.PlaneGeometry(3.4,3),tm);m.position.set(0,y+1.75,zW+.02);grp.add(m);for(let k=0;k<11;k++)bx(grp,.08,.7+(k%3)*.25,.05,pal.accent,-1.6+k*.32,y-.2-(k%3)*.25,zW+.04)}
      else{const pm=new THREE.MeshStandardMaterial({map:fabTex("band","#f2ead8",pal.art),roughness:1});const m=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.3),pm);m.position.set(0,y+1,zW+.02);grp.add(m);
        for(let k=0;k<6;k++){bx(grp,.5,.6,.03,"#fff",-1.5+k*.6,y+2.1-(k%2)*.12,zW+.03)}}}
    const dk=deskOf[i];
    if(dk&&has("lamp-desk")){const grp=reg("lamp-desk#"+i,new THREE.Group());dk.add(grp);cy(grp,.28,.3,.08,"#2b2b2b",-1.2,2.48,-.55);const arm=cy(grp,.035,.035,1.4,"#2b2b2b",-1.2,2.55,-.55);
      rb(grp,.95,.12,.32,.05,"#2b2b2b",-.85,3.9,-.4,{emissive:"#fff1c9",emissiveIntensity:.3})}
    if(dk&&slot("deskstore")==="hutch"){const grp=reg("hutch#"+i,new THREE.Group());dk.add(grp);bx(grp,3.4,.1,.9,hp.wood,0,3.95,-.5);for(const x of [-1.65,1.65])bx(grp,.1,1.5,.9,hp.wood,x,2.48,-.5);
      [pal.accent,pal.art,"#d8d2c4",pal.accent,"#3b3b3b","#b98b5c"].forEach((c,k)=>bx(grp,.22,.75+(k%3)*.12,.65,c,-1.3+k*.26,4.05,-.5))}
    if(dk&&has("power")){const grp=reg("power#"+i,new THREE.Group());dk.add(grp);rb(grp,1.2,.14,.32,.05,"#f2f2f2",-.3,0,-.75);bx(grp,.12,.08,.1,"#d33",.25,.14,-.75)}
    // hamper / cart near the dresser or bed foot, only where free
    const tryAt=(cands,size,fn)=>{for(const [x,z] of cands){const r=[x-size,z-size,x+size,z+size];if(free(r)){FP.push(r);fn(x,z);return true}}return false};
    const bf=local(g,4.2,0,-.9),bf2=local(g,4.2,0,.9),bh=local(g,-4.3,0,-.9);
    if(has("hamper"))tryAt([[bf.x,bf.z],[bh.x,bh.z],[bf2.x,bf2.z]],.75,(x,z)=>{const grp=reg("hamper#"+i,new THREE.Group());room.add(grp);cy(grp,.7,.62,2.1,pal.curt,x,0,z,{roughness:1});cy(grp,.71,.71,.12,shade(pal.curt,-.15),x,2.0,z)});
    if(slot("deskstore")==="cart"){const c2=local(g,4.25,0,.85),c3=local(g,-4.3,0,.85);tryAt([[c2.x,c2.z],[c3.x,c3.z],[bf.x,bf.z]],.62,(x,z)=>{const grp=reg("cart#"+i,new THREE.Group());room.add(grp);
      for(let k=0;k<3;k++)rb(grp,1.2,.32,1,.06,pal.accent,x,.35+k*.85,z,{roughness:.5});for(const [a,b2] of [[-.55,-.45],[.55,-.45],[-.55,.45],[.55,.45]])cy(grp,.03,.03,2.5,"#9a9a9a",x+a,.1,z+b2,{metalness:.7})})}
  }
  // shared items
  const sp=d.lay.spots,rug=slot("rug");
  if(rug)for(const [cx,cz,rw,rd] of sp.rug){const grp=reg(rug,new THREE.Group());room.add(grp);const m=new THREE.MeshStandardMaterial({map:rugTex(rug,pal.rug,pal.accent),roughness:1});
    const t=rug==="rug-shag"?.12:.05;const rr=rb(grp,rw,t,rd,rug==="rug-shag"?.4:.04,m,cx,.005,cz);rr.castShadow=false}
  const fs=sp.fridge&&pose(sp.fridge[0],sp.fridge[1],1.7);
  if(fs&&has("fridge")){const g=reg("fridge",new THREE.Group());rb(g,1.7,2.8,1.7,.08,"#2c2d30",0,0,0,{roughness:.35,metalness:.3});bx(g,1.6,.03,.04,"#555",0,2.0,.86);bx(g,.06,.7,.08,"#b8b8b8",.62,1.1,.9,{metalness:.8});put(g,fs);FP.push(fpOf(fs,1.7,1.7))}
  if(fs&&has("micro")){const g=reg("micro",new THREE.Group());rb(g,1.55,.95,1.25,.05,"#3a3b3e",0,2.8,-.1,{roughness:.35,metalness:.3});bx(g,.95,.62,.03,"#141414",-.2,2.95,.53,{roughness:.1});bx(g,.3,.62,.03,"#666",.5,2.95,.53);put(g,fs)}
  if(has("curtains"))for(const wn of rt.windows){const g=reg("curtains",new THREE.Group()),cm=M(pal.curt,{roughness:1}),ww=wn.w,tall=hp.win==="tall";
    for(const sgn of [-1,1])for(let k=0;k<4;k++)cy(g,.17,.17,tall?7.2:6.6,cm,sgn*(ww/2+.25+k*.3),.6,.5+(k%2)*.1,null,10);bx(g,ww+3,.08,.08,"#6b6b6b",0,7.9,.5,{metalness:.6});
    if(wn.wall==="W"){g.position.set(wn.c,0,D);g.rotation.y=Math.PI}else if(wn.wall==="R"){g.position.set(W,0,wn.c);g.rotation.y=-Math.PI/2}else{g.position.set(0,0,wn.c);g.rotation.y=Math.PI/2}
    room.add(g);winParts[wn.wall].push(g)}
  if(has("mirror")){const [a,b]=rt.doors[0],g=reg("mirror",new THREE.Group());room.add(g);bx(g,1.25,4.4,.06,"#e9e5dd",(a+b)/2+.4,1.6,.19);bx(g,1.05,4.2,.03,"#dfeef5",(a+b)/2+.4,1.7,.23,{roughness:.03,metalness:.9})}
  if(has("plant")&&sp.plant){const [x,z]=sp.plant,r=[x-.6,z-.6,x+.6,z+.6];if(free(r)){FP.push(r);const g=reg("plant",new THREE.Group());room.add(g);cy(g,.45,.36,.95,"#ece6db",x,0,z);
    const lm=M("#4f7a4a",{roughness:.7}),lm2=M("#6e9a5c",{roughness:.7});seed=4;for(let k=0;k<26;k++){const a=rnd()*6.28,h=1.1+rnd()*2.2,rr=.15+rnd()*.55,lf=new THREE.Mesh(new THREE.SphereGeometry(.28,8,6),k%2?lm:lm2);lf.scale.set(1,.35,.55);lf.position.set(x+Math.cos(a)*rr,h,z+Math.sin(a)*rr);lf.rotation.set(rnd(),a,rnd()*.8);lf.castShadow=true;g.add(lf)}}}
  if(has("lamp-floor")&&sp.lamp){const [x,z]=sp.lamp,r=[x-.5,z-.5,x+.5,z+.5];if(free(r)){FP.push(r);const g=reg("lamp-floor",new THREE.Group());room.add(g);cy(g,.45,.5,.1,"#2a2a2a",x,0,z,{metalness:.5});cy(g,.045,.045,5.6,"#2a2a2a",x,0,z,{metalness:.5});
    const sh=new THREE.Mesh(new THREE.CylinderGeometry(.42,.62,.75,24,1,true),M("#f3ead8",{emissive:"#ffdca0",emissiveIntensity:.9,side:THREE.DoubleSide}));sh.position.set(x,5.85,z);g.add(sh);
    const pl=new THREE.PointLight(0xffd9a0,1.2,12,1);pl.position.set(x,5.6,z);g.add(pl)}}
  const seat=slot("seat");
  if(seat&&sp.seat){const [x,z]=sp.seat,r=[x-1.2,z-1.2,x+1.2,z+1.2];if(free(r)){FP.push(r);const g=reg(seat,new THREE.Group());room.add(g);
    if(seat==="bean"){const m=new THREE.Mesh(new THREE.SphereGeometry(1.35,32,20),M(pal.accent,{roughness:.9}));m.scale.set(1,.62,1);m.position.set(x,.8,z);m.castShadow=true;g.add(m);const m2=m.clone();m2.scale.set(.75,.45,.5);m2.position.set(x,1.5,z+.6);g.add(m2)}
    else if(seat==="pouf"){rb(g,2,1.25,2,.45,M(pal.accent,{map:fabTex("knit",pal.accent,pal.accent),roughness:1}),x,0,z)}
    else{for(const [a,b2] of [[-.9,-.9],[.9,-.9],[-.9,.9],[.9,.9]]){const l=cy(g,.035,.035,2.7,"#1d1d1d",x+a*.7,0,z+b2*.7,{metalness:.6});l.rotation.set(b2*.3,0,-a*.3)}
      const sling=rb(g,1.9,.12,2.1,.4,M(pal.accent,{roughness:1}),x,1.1,z);sling.rotation.x=-.45}}}
  if(has("fairy")){const g=reg("fairy",new THREE.Group());room.add(g);const mm=M("#fff3c4",{emissive:"#ffcf6b",emissiveIntensity:2});
    const run=(x0,z0,x1,z1)=>{const n=Math.round(Math.hypot(x1-x0,z1-z0)/.42);for(let k=0;k<=n;k++){const t=k/n,s=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),mm);s.position.set(x0+(x1-x0)*t,7.5-Math.sin(t*Math.PI*3)**2*.45,z0+(z1-z0)*t);if(!rt.blocks.some(b=>s.position.x>b[0]-.3&&s.position.x<b[2]+.3&&s.position.z>b[1]-.3&&s.position.z<b[3]+.3)&&!rt.slopes.some(b=>s.position.x>b[0]&&s.position.x<b[1]&&s.position.z>b[2]-.5))g.add(s)}};
    run(.12,3,.12,D-.6);run(W-.12,3,W-.12,D-.6)}
  if(has("candles-led")){const dr=room.children.find(o=>o.userData.key==="bcdresser");if(dr){const grp=reg("candles-led",new THREE.Group());dr.add(grp);[.26,.42,.34].forEach((h,k)=>cy(grp,.12,.12,h,"#fbf6ea",.25+k*.28,2.55,.25,{emissive:"#ffcf7a",emissiveIntensity:.5}))}}
  room.scale.x=MIR;room.position.x=MIR<0?W/2:-W/2;room.position.z=-D/2;
  room.updateMatrixWorld(true);sun.position.set(-8*MIR,26,-10);sun.target.position.set(0,0,0);bulb.position.set(0,7.6,0);
  setView(curView);
}

/* camera orbit */
let th=2.45,ph=.9,rad=30,curView="corner";const tgt=new THREE.Vector3(0,2,0);
function setView(v){curView=v;const m=Math.max(W,D);
  if(v==="corner"){th=2.35;ph=.88;rad=m*1.75}else if(v==="top"){th=Math.PI;ph=.06;rad=m*2.1}else{th=0;ph=1.05;rad=m*1.55}
  draw()}
function draw(){const w=fig.clientWidth,h=fig.clientHeight;if(!w)return;R.setSize(w,h,false);cam.aspect=w/h;
  const r=rad*(cam.aspect<1?1.45:1);cam.position.set(tgt.x+r*Math.sin(ph)*Math.sin(th),tgt.y+r*Math.cos(ph),tgt.z-r*Math.sin(ph)*Math.cos(th));cam.lookAt(tgt);cam.updateProjectionMatrix();
  for(const k in walls){const g=walls[k],c=room.localToWorld(g.userData.c.clone()),n=g.userData.n.clone();n.x*=MIR;const vis=cam.position.clone().sub(c).dot(n)>0||ph<.15;g.visible=vis;(winParts[k]||[]).forEach(o=>o.visible=vis)}
  R.render(scene,cam)}
const ro=new ResizeObserver(draw);ro.observe(fig);
const ptrs=new Map();let pinch=0;
fig.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});fig.setPointerCapture(e.pointerId);fig.style.cursor="grabbing"});
fig.addEventListener("pointermove",e=>{const p=ptrs.get(e.pointerId);if(!p)return;
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];const d0=Math.hypot(a.x-b.x,a.y-b.y);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});const [c,d2]=[...ptrs.values()];const d1=Math.hypot(c.x-d2.x,c.y-d2.y);if(d0)rad=Math.max(8,Math.min(90,rad*d0/d1));draw();return}
  th-=(e.clientX-p.x)*.008;ph=Math.max(.06,Math.min(1.45,ph-(e.clientY-p.y)*.006));ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});draw()});
const end=e=>{ptrs.delete(e.pointerId);if(!ptrs.size)fig.style.cursor="grab"};fig.addEventListener("pointerup",end);fig.addEventListener("pointercancel",end);
fig.addEventListener("wheel",e=>{e.preventDefault();rad=Math.max(8,Math.min(90,rad*(1+e.deltaY*.001)));draw()},{passive:false});
function highlight(key,on){const gs=groups[key]||groups[key.split("#")[0]]||[];
  gs.forEach(g=>g.traverse(o=>{if(!o.isMesh)return;if(on){if(!o.userData.m){o.userData.m=o.material;o.material=o.material.clone();o.material.emissive=lin("#d9b45a");o.material.emissiveIntensity=.6}}else if(o.userData.m){o.material=o.userData.m;o.userData.m=null}}));draw()}


  return {build,setView,highlight,dispose(){ro.disconnect();R.dispose()}};
}
