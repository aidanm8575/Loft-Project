// @ts-nocheck
/* Imperative three.js room builder, ported from the prototype. One instance per <canvas>. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { oakFloor, vctFloor, carpetFloor, paintedWall, woodGrain, fabric, repeat } from "./textures";

export type Quality = "high" | "medium" | "low";
/** Picks a render quality from the device: phones get "medium", weak devices "low". */
export function autoQuality(): Quality {
  if (typeof navigator === "undefined") return "medium";
  const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || matchMedia("(pointer: coarse)").matches;
  const mem = (navigator as any).deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 8;
  if (mem <= 3 || cores <= 3) return "low";
  return mobile ? "medium" : "high";
}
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

/** 2D plan, drawn as if standing in the doorway: corridor/door wall at the bottom, windows at the top. */
export function planSvg(d){d.fps=d.fps||footprints(d);const mir=!!d.mirror,rt=d.rt,s=Math.min(250/rt.w,260/rt.d,15),w=rt.w*s,h=rt.d*s,ox=30,oy=12,X=v=>ox+(mir?rt.w-v:v)*s,Y=v=>oy+(rt.d-v)*s;
  const rect=(x0,z0,x1,z1,a)=>{const xa=Math.min(X(x0),X(x1));return `<rect x="${xa}" y="${Y(Math.max(z0,z1))}" width="${Math.abs(X(x1)-X(x0))}" height="${Math.abs(z1-z0)*s}" ${a}/>`};
  let g=`<svg viewBox="0 0 ${w+50} ${h+44}" role="img" aria-label="Floor plan ${ft(rt.w)} by ${ft(rt.d)}, door at the bottom, windows at the top">`;
  for(const [x0,z0,x1,z1] of rt.blocks)g+=rect(x0,z0,x1,z1,`fill="var(--line)"`);
  for(const [x0,x1,z0,z1] of rt.slopes)g+=rect(x0,z0,x1,z1,`fill="var(--line)" opacity=".5"`);
  for(const f of d.fps)g+=rect(f[1][0],f[1][1],f[1][2],f[1][3],`fill="${f[0]==="bed"?"var(--maroon)":"var(--mute)"}" opacity="${f[0]==="bed"?.28:.18}" rx="2"`);
  g+=`<rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="3"/>`;
  for(const [x0,z0,x1,z1] of rt.parts)g+=`<line x1="${X(x0)}" y1="${Y(z0)}" x2="${X(x1)}" y2="${Y(z1)}" stroke="currentColor" stroke-width="2.5"/>`;
  for(const [x,z,cw,cd] of rt.closets)g+=rect(x,z,x+cw,z+cd,`fill="var(--goldbg)" stroke="var(--gold)"`);
  for(const [a,b] of rt.doors){const xa=Math.min(X(a),X(b)),r=(b-a)*s,yb=oy+h;g+=`<rect x="${xa}" y="${yb-2.5}" width="${r}" height="5" fill="var(--panel)"/><path d="M${xa} ${yb} a${r} ${r} 0 0 0 ${r} ${-r}" fill="none" stroke="var(--mute)"/>`}
  for(const wn of rt.windows){if(wn.wall==="W")g+=`<rect x="${Math.min(X(wn.c-wn.w/2),X(wn.c+wn.w/2))}" y="${oy-2.5}" width="${wn.w*s}" height="5" fill="#7fb3d9"/>`;
    else{const right=(wn.wall==="R")!==mir,xr=right?ox+w-2.5:ox-2.5;g+=`<rect x="${xr}" y="${Y(wn.c+wn.w/2)}" width="5" height="${wn.w*s}" fill="#7fb3d9"/>`}}
  g+=`<text x="${ox+w/2}" y="${oy+h+30}" text-anchor="middle">${ft(rt.w)} wide · door side</text><text transform="translate(${ox-12} ${oy+h/2}) rotate(-90)" text-anchor="middle">${ft(rt.d)} deep</text></svg>`;
  return g}



export function createScene(cv,fig,opts={}){
let Q=opts.quality||autoQuality();
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:"high-performance"});
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;
R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.0;
RectAreaLightUniformsLib.init();
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,.1,300);
// image-based lighting from a neutral interior: gives soft bounce light and believable reflections
const pmrem=new THREE.PMREMGenerator(R);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.42;
scene.add(new THREE.HemisphereLight(0xf4efe8,0x8a7864,.55));
const sun=new THREE.DirectionalLight(0xfff1dc,3.2);sun.castShadow=true;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=4;
scene.add(sun);scene.add(sun.target);
const bulb=new THREE.PointLight(0xffe4c4,28,0,2);bulb.castShadow=false;scene.add(bulb);
let skyLights=[];
// post-processing (high quality only): ambient occlusion grounds every object
let composer=null,gtao=null;
function applyQuality(){
  R.setPixelRatio(Q==="high"?Math.min(devicePixelRatio,2):Q==="medium"?Math.min(devicePixelRatio,1.6):1);
  sun.shadow.mapSize.set(Q==="low"?1024:2048,Q==="low"?1024:2048);sun.shadow.map?.dispose();sun.shadow.map=null;
  if(Q==="high"&&!composer){const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4});composer=new EffectComposer(R,rt);composer.addPass(new RenderPass(scene,cam));
    gtao=new GTAOPass(scene,cam,1,1);gtao.blendIntensity=.85;gtao.updateGtaoMaterial({radius:1.4,distanceExponent:1.6,thickness:1.2,scale:1,samples:16});gtao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:6,rings:2,samples:16});
    composer.addPass(gtao);composer.addPass(new OutputPass())}
  if(Q!=="high"&&composer){composer.dispose();composer=null;gtao=null}
}
applyQuality();
const TEX=()=>Q==="high"?1024:512;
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
const wmats={};
/** Wood-laminate material for BC furniture (grain + normal + roughness). */
function WM(c){if(wmats[c])return wmats[c];const t=woodGrain(c,512);return wmats[c]=new THREE.MeshStandardMaterial({map:t.map,normalMap:t.normalMap,roughnessMap:t.roughnessMap,normalScale:new THREE.Vector2(.4,.4)})}
let blobTex=null;
/** Soft contact shadow under a footprint: cheap ambient occlusion that works on every device. */
function contact(r,strength=.38){if(!blobTex){const c=document.createElement("canvas");c.width=c.height=128;const g=c.getContext("2d");const gr=g.createRadialGradient(64,64,10,64,64,64);gr.addColorStop(0,"rgba(0,0,0,1)");gr.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=gr;g.fillRect(0,0,128,128);blobTex=new THREE.CanvasTexture(c)}
  const [x0,z0,x1,z1]=r,m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0+.9,z1-z0+.9),new THREE.MeshBasicMaterial({map:blobTex,transparent:true,opacity:Q==="high"?strength*.6:strength,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.set((x0+x1)/2,.012,(z0+z1)/2);m.renderOrder=1;room.add(m)}
/** Adds gentle wrinkles to the top of a duvet/rounded geometry. */
function wrinkle(geo,amp,seed=1){const p=geo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y>.05){p.setY(i,y+amp*(Math.sin(x*3.1+seed)*Math.cos(z*2.3+seed*2)+Math.sin(x*7.7+z*5.3)*.35))}}p.needsUpdate=true;geo.computeVertexNormals();return geo}

/* furniture builders: length along local x, depth along z, back at -z */
const DIM={bed:[6.9,3.4],desk:[3.6,2.0],dresser:[2.6,1.8],fridge:[1.7,1.7]};
function makeBed(hp,lift){const g=new THREE.Group(),w=WM(hp.wood),y0=lift?.55:0;
  for(const [x,z] of [[-3.3,-1.55],[3.3,-1.55],[-3.3,1.55],[3.3,1.55]])bx(g,.22,1.3,.22,w,x,y0,z);
  bx(g,6.8,.35,.12,w,0,y0+.75,-1.6);bx(g,6.8,.35,.12,w,0,y0+.75,1.6);
  rb(g,.18,2.6,3.4,.05,w,-3.36,y0+.6,0);rb(g,.18,1.7,3.4,.05,w,3.36,y0+.6,0);
  rb(g,6.5,.55,3.15,.18,"#2f4a6b",0,y0+1.1,0,{roughness:.42});
  if(lift)for(const [x,z] of [[-3.3,-1.55],[3.3,-1.55],[-3.3,1.55],[3.3,1.55]])cy(g,.22,.3,.55,"#e9e9ea",x,0,z);
  return g}
function makeDesk(hp){const g=new THREE.Group(),w=WM(hp.wood),ws=hp.wood;
  rb(g,3.6,.13,2,.04,w,0,2.35,0);bx(g,.12,2.35,1.85,w,-1.7,0,0);
  bx(g,1.3,2.35,1.85,w,1.1,0,0);for(let k=0;k<3;k++){bx(g,1.2,.66,.04,WM(shade(ws,-.05)),1.1,.15+k*.72,.94);cy(g,.04,.04,.05,"#c8b48a",1.1,.45+k*.72,.97).rotation.x=Math.PI/2}
  bx(g,2.1,.5,.06,WM(shade(ws,-.08)),-.5,1.6,-.9);
  // props: laptop + mug
  rb(g,1.05,.06,.72,.03,"#9aa0a6",-.35,2.48,.35,{metalness:.4,roughness:.35});cy(g,.13,.12,.3,"#ffffff",.75,2.48,.2);
  return g}
function makeChair(hp){const g=new THREE.Group(),w=WM(shade(hp.wood,-.04));
  rb(g,1.45,.14,1.4,.05,w,0,1.45,0);rb(g,1.45,1.15,.12,.04,w,0,1.85,.62);
  for(const [x,z] of [[-.6,-.58],[.6,-.58],[-.6,.58],[.6,.58]])bx(g,.11,1.45,.11,w,x,0,z);
  return g}
function makeDresser(hp){const g=new THREE.Group(),w=WM(hp.wood),ws=hp.wood;
  rb(g,2.6,2.55,1.8,.04,w,0,0,0);for(let k=0;k<3;k++){bx(g,2.4,.72,.04,WM(shade(ws,-.05)),0,.18+k*.79,.9);cy(g,.05,.05,.06,"#c8b48a",-.6,.52+k*.79,.93).rotation.x=Math.PI/2;cy(g,.05,.05,.06,"#c8b48a",.6,.52+k*.79,.93).rotation.x=Math.PI/2}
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
  W=rt.w;D=rt.d;MIR=d.mirror?1:-1; // -1 keeps x=0 on your left when facing the window
  const H=8.5,TH=.35;
  // floor
  const fp0=hp.floor==="oak"?oakFloor(hp.fc,TEX()):hp.floor==="tile"?vctFloor(hp.fc,TEX()):carpetFloor(hp.fc,512),tile=hp.floor==="tile"?2:3,ftx=repeat(fp0,W/tile,D/tile);
  const fm=new THREE.MeshStandardMaterial({...ftx,normalScale:new THREE.Vector2(.6,.6),envMapIntensity:hp.floor==="carpet"?.2:.8});
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(W,D),fm);fl.rotation.x=-Math.PI/2;fl.position.set(W/2,0,D/2);fl.receiveShadow=true;room.add(fl);
  const ceil=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshStandardMaterial({color:"#f4f2ee",roughness:.95}));ceil.rotation.x=Math.PI/2;ceil.position.set(W/2,H,D/2);ceil.visible=false;room.add(ceil);walls.ceil=ceil;
  const fix=new THREE.Mesh(new THREE.CylinderGeometry(.7,.75,.12,32),new THREE.MeshStandardMaterial({color:"#ffffff",emissive:"#fff4e0",emissiveIntensity:1.4}));fix.position.set(W/2,H-.07,D/2);fix.visible=false;room.add(fix);walls.fix=fix;
  // walls with baseboards
  const wallPBR=paintedWall(hp.wall,hp.block,TEX());
  const tall=hp.win==="tall",SILL=tall?2.6:3,WH=tall?5.4:4.4;
  const wm=new THREE.MeshStandardMaterial({...repeat(wallPBR,1,1),normalScale:new THREE.Vector2(.5,.5),envMapIntensity:.5});
  // Each wall is split around its window openings so daylight comes in and casts real shadows.
  const mkWall=(key,len,nx,nz)=>{const g=new THREE.Group(),mat=wm.clone();g.userData.mat=mat;
    const ops=rt.windows.filter(w=>w.wall===key).map(w=>[w.c-w.w/2,w.c+w.w/2]).sort((a,b)=>a[0]-b[0]);
    const piece=(a,b,y0,y1)=>{if(b-a<.01||y1-y0<.01)return;const L=b-a,h=y1-y0,m=new THREE.Mesh(new THREE.BoxGeometry(nz?L:TH,h,nz?TH:L),mat);const c=(a+b)/2;
      if(nz)m.position.set(c,y0+h/2,key==="C"?-TH/2:D+TH/2);else m.position.set(key==="L"?-TH/2:W+TH/2,y0+h/2,c);m.castShadow=m.receiveShadow=true;g.add(m)};
    let a=nz?-TH:0;const end=nz?len+TH:len;for(const [o0,o1] of ops){piece(a,o0,0,H);piece(o0,o1,0,SILL);piece(o0,o1,SILL+WH,H);a=o1}piece(a,end,0,H);
    const bb=nz?bx(g,len,.42,.06,hp.trim,len/2,0,key==="C"?.03:D-.03):bx(g,.06,.42,len,hp.trim,key==="L"?.03:W-.03,0,len/2);
    g.userData.n=new THREE.Vector3(nx,0,nz);g.userData.c=new THREE.Vector3(nz?W/2:(key==="L"?0:W),4,nz?(key==="C"?0:D):D/2);room.add(g);walls[key]=g};
  wm.map.repeat.set(W/4,H/4);wm.normalMap.repeat.set(W/4,H/4);wm.roughnessMap.repeat.set(W/4,H/4);
  mkWall("C",W,0,1);mkWall("W",W,0,-1);mkWall("L",D,1,0);mkWall("R",D,-1,0);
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
  skyLights.forEach(l=>l.parent&&l.parent.remove(l));skyLights=[];
  for(const wn of rt.windows){const g=new THREE.Group();room.add(g);const sill=SILL,wh=WH,ww=wn.w;
    const gl=new THREE.MeshPhysicalMaterial({color:"#ffffff",roughness:.02,metalness:0,transparent:true,opacity:.12,envMapIntensity:1.2});
    bx(g,ww,wh,.03,gl,0,sill,-.05);bx(g,ww+.4,.22,.55,hp.trim,0,sill-.2,.25);
    // bright daylight beyond the glass (sky, distant trees)
    const sky=new THREE.Mesh(new THREE.PlaneGeometry(ww+6,wh+5),new THREE.MeshBasicMaterial({color:"#eaf3fb",toneMapped:false}));sky.position.set(0,sill+wh/2,-3);sky.userData.sky=1;g.add(sky);
    const trees=new THREE.Mesh(new THREE.PlaneGeometry(ww+6,2.2),new THREE.MeshBasicMaterial({color:"#9fb59a",toneMapped:false}));trees.position.set(0,sill+.6,-2.9);trees.userData.sky=1;g.add(trees);
    // soft skylight pouring in through the opening
    const sl=new THREE.RectAreaLight(0xe8f1ff,Q==="low"?3:4.2,ww,wh);sl.position.set(0,sill+wh/2,.1);sl.lookAt(0,sill+wh/2,5);g.add(sl);skyLights.push(sl);
    for(const yy of [sill-.05,sill+wh-.1])bx(g,ww+.3,.15,.12,hp.trim,0,yy,.05);for(const xx of [-ww/2-.08,ww/2+.08])bx(g,.16,wh+.1,.12,hp.trim,xx,sill,.05);
    bx(g,ww,.12,.1,hp.trim,0,sill+wh/2,.05);if(tall)bx(g,.08,wh,.08,hp.trim,0,sill,.05);
    if(hp.heat==="rad"){for(let k=0;k<12;k++)rb(g,.16,2.1,.55,.06,"#d9d6cf",-ww/2+.5+k*(ww-1)/11,.15,.45,{metalness:.3,roughness:.5});bx(g,ww-.6,.1,.6,"#cfcbc3",0,2.2,.45)}
    else bx(g,ww+1,.75,.35,"#efede8",0,.2,.22);
    if(wn.wall==="W"){g.position.set(wn.c,0,D);g.rotation.y=Math.PI}else if(wn.wall==="R"){g.position.set(W,0,wn.c);g.rotation.y=-Math.PI/2}else{g.position.set(0,0,wn.c);g.rotation.y=Math.PI/2}
    winParts[wn.wall].push(g);g.userData.keep=[sky,trees];
    const fpw=wn.wall==="W"?[wn.c-ww/2,D-.8,wn.c+ww/2,D]:wn.wall==="R"?[W-.8,wn.c-ww/2,W,wn.c+ww/2]:[0,wn.c-ww/2,.8,wn.c+ww/2];if(hp.heat==="rad")FP.push(fpw)}
  // built-ins listed in the floor plan (bathroom doors, shelves, sinks…)
  for(const bi of rt.builtIns||[]){const g=new THREE.Group();room.add(g);
    if(/door/.test(bi.kind)){bx(g,bi.w+.4,7.3,.06,hp.trim,bi.x+bi.w/2,0,bi.z+bi.d);bx(g,bi.w,7,.08,WM(shade(hp.wood,-.1)),bi.x+bi.w/2,0,bi.z+bi.d+.04);cy(g,.06,.06,.2,"#c9b27c",bi.x+.35,3.3,bi.z+bi.d+.15,{metalness:.8,roughness:.25}).rotation.x=Math.PI/2}
    else bx(g,bi.w,bi.h,bi.d,WM(hp.wood),bi.x+bi.w/2,0,bi.z+bi.d/2)}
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
    if(bed){const grp=reg(bed+"#"+i,new THREE.Group());g.add(grp);const pat=PAT[bed]||"solid",fb=repeat(fabric(pal.bedding,pal.accent,pat,512),2.2,1.2),m=new THREE.MeshStandardMaterial({...fb,normalScale:new THREE.Vector2(.7,.7),envMapIntensity:.25});
      const duv=new THREE.Mesh(wrinkle(new THREE.BoxGeometry(5.4,.42,3.6,48,2,32),.035,i+1),m);duv.position.set(.65,y0+1.62+.21,0);duv.castShadow=duv.receiveShadow=true;grp.add(duv);rb(grp,5.3,1.05,.12,.06,m,.7,y0+.75,1.72);rb(grp,5.3,1.05,.12,.06,m,.7,y0+.75,-1.72);rb(grp,.12,1.05,3.6,.06,m,3.33,y0+.75,0);
      rb(grp,1.2,.38,2.9,.18,M(shade(pal.bedding,.05)),-2.15,y0+1.75,0);
      const pm=new THREE.MeshStandardMaterial({...repeat(fabric("#f7f5f0","#f7f5f0","solid",256),1,1),envMapIntensity:.2});
      for(const z of [-.75,.75]){const pl=new THREE.Mesh(new THREE.SphereGeometry(.5,28,16),pm);pl.scale.set(.95,.42,1.42);pl.position.set(-2.78,y0+1.95,z);pl.rotation.z=.12;pl.castShadow=pl.receiveShadow=true;grp.add(pl)}}
    if(has("topper")){const grp=reg("topper#"+i,new THREE.Group());g.add(grp);rb(grp,6.45,.2,3.12,.08,"#fffdf6",0,y0+1.63,0)}
    if(has("pillows")){const grp=reg("pillows#"+i,new THREE.Group());g.add(grp);
      [[pal.accent,-.55,1.05],[pal.art,.55,.95]].forEach(([c,z,sz],k)=>{const pm=new THREE.MeshStandardMaterial({...repeat(fabric(c,c,k?"knit":"solid",256),1,1),envMapIntensity:.2});const pl=new THREE.Mesh(new THREE.SphereGeometry(.5,24,16),pm);pl.scale.set(.42,sz,sz);pl.position.set(-2.4,y0+2.3,z);pl.rotation.z=-.3;pl.castShadow=true;grp.add(pl)})}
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
  if(rug)for(const [cx,cz,rw,rd] of sp.rug){const grp=reg(rug,new THREE.Group());room.add(grp);const cpt=carpetFloor("#808080",256),m=new THREE.MeshStandardMaterial({map:rugTex(rug,pal.rug,pal.accent),normalMap:cpt.normalMap,normalScale:new THREE.Vector2(.8,.8),roughness:1,envMapIntensity:.15});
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
  for(const f of FP)if(f[2]-f[0]<8&&f[3]-f[1]<8)contact(f);
  room.scale.x=MIR;room.position.x=MIR<0?W/2:-W/2;room.position.z=-D/2;
  room.updateMatrixWorld(true);
  // afternoon sun coming in through the window wall
  const sunP=room.localToWorld(new THREE.Vector3(W*.3,13,D+14)),sunT=room.localToWorld(new THREE.Vector3(W*.55,0,D*.45));sun.position.copy(sunP);sun.target.position.copy(sunT);
  const ext=Math.max(W,D)*.95;Object.assign(sun.shadow.camera,{left:-ext,right:ext,top:ext,bottom:-ext,near:1,far:80});sun.shadow.camera.updateProjectionMatrix();
  bulb.position.copy(room.localToWorld(new THREE.Vector3(W/2,H-.6,D/2)));
  setView(curView,true);
}

/* camera orbit */
let th=2.45,ph=.9,rad=30,curView="eye",yaw=0,pitch=-.08;const tgt=new THREE.Vector3(0,2,0);
let anim=0;
/** Face the middle of the room from the doorway. */
function eyeYaw(){const door=(roomRef.doors&&roomRef.doors[0])||[W/2-1.5,W/2+1.5],px=(door[0]+door[1])/2;
  // aim at the middle of the room the door opens into (stop at the first inside wall on either side)
  const xs=(roomRef.parts||[]).filter(p=>p[0]===p[2]&&p[3]-p[1]>D*.4).map(p=>p[0]);const right=Math.min(W,...xs.filter(x=>x>px)),left=Math.max(0,...xs.filter(x=>x<px));
  return Math.atan2((left+right)/2-px,D*.7-1.1)}
/** Glide the camera to a preset view (eases over ~0.6 s; instant when switching in/out of walk-in or with reduced motion). */
function setView(v,instant){const m=Math.max(W,D),from={th,ph,rad,yaw,pitch},to={...from};
  if(v==="corner")Object.assign(to,{th:2.35,ph:.88,rad:m*1.75});else if(v==="top")Object.assign(to,{th:.001,ph:.06,rad:m*2.1});else if(v==="eye")Object.assign(to,{yaw:eyeYaw(),pitch:-.1});else Object.assign(to,{th:0,ph:1.05,rad:m*1.55});
  const jump=instant||(v==="eye")!==(curView==="eye")||matchMedia("(prefers-reduced-motion: reduce)").matches;curView=v;cancelAnimationFrame(anim);
  if(jump){({th,ph,rad,yaw,pitch}=to);draw();return}
  const t0=performance.now(),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const step=now=>{const t=Math.min(1,(now-t0)/600),e=ease(t);th=from.th+(to.th-from.th)*e;ph=from.ph+(to.ph-from.ph)*e;rad=from.rad+(to.rad-from.rad)*e;yaw=from.yaw+(to.yaw-from.yaw)*e;pitch=from.pitch+(to.pitch-from.pitch)*e;draw();if(t<1)anim=requestAnimationFrame(step)};
  anim=requestAnimationFrame(step)}
let lastSize="";
function draw(){const w=fig.clientWidth,h=fig.clientHeight;if(!w)return;
  if(lastSize!==w+"x"+h){R.setSize(w,h,false);composer?.setSize(w,h);lastSize=w+"x"+h}cam.aspect=w/h;
  const eye=curView==="eye";
  if(eye){// standing just inside the door, 5′4″ eye height, looking toward the window
    const door=(roomRef.doors&&roomRef.doors[0])||[W/2-1.5,W/2+1.5],p=room.localToWorld(new THREE.Vector3((door[0]+door[1])/2,5.35,1.1));cam.position.copy(p);cam.fov=62;
    const dir=new THREE.Vector3(Math.sin(yaw)*MIR,Math.sin(pitch),Math.cos(yaw)).normalize();cam.lookAt(p.clone().add(dir))}
  else{cam.fov=38;const r=rad*(cam.aspect<1?1.45:1);cam.position.set(tgt.x+r*Math.sin(ph)*Math.sin(th),tgt.y+r*Math.cos(ph),tgt.z-r*Math.sin(ph)*Math.cos(th));cam.lookAt(tgt)}
  cam.updateProjectionMatrix();
  for(const k of ["C","W","L","R"]){const g=walls[k];if(!g)continue;const c=room.localToWorld(g.userData.c.clone()),n=g.userData.n.clone();n.x*=MIR;
    const vis=eye||cam.position.clone().sub(c).dot(n)>0||ph<.15;
    // hidden walls still cast shadows, so daylight stays the same from every angle
    g.userData.mat.colorWrite=vis;g.userData.mat.depthWrite=vis;g.children.forEach(o=>{if(o.material!==g.userData.mat)o.visible=vis});
    (winParts[k]||[]).forEach(o=>{o.children.forEach(ch=>{if(!ch.isLight)ch.visible=vis&&(!ch.userData.sky||eye||ph>.25)})})}
  if(walls.ceil){walls.ceil.visible=eye;walls.fix.visible=eye}
  if(composer)composer.render();else R.render(scene,cam)}
const ro=new ResizeObserver(draw);ro.observe(fig);
const ptrs=new Map();let pinch=0;
fig.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});fig.setPointerCapture(e.pointerId);fig.style.cursor="grabbing"});
let vx=0,vy=0,lastMove=0;
fig.addEventListener("pointermove",e=>{const p=ptrs.get(e.pointerId);if(!p)return;cancelAnimationFrame(anim);vx=e.clientX-p.x;vy=e.clientY-p.y;lastMove=performance.now();
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];const d0=Math.hypot(a.x-b.x,a.y-b.y);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});const [c,d2]=[...ptrs.values()];const d1=Math.hypot(c.x-d2.x,c.y-d2.y);if(d0)rad=Math.max(8,Math.min(90,rad*d0/d1));draw();return}
  if(curView==="eye"){yaw-=(e.clientX-p.x)*.005;pitch=Math.max(-.7,Math.min(.5,pitch+(e.clientY-p.y)*.004))}else{th-=(e.clientX-p.x)*.008;ph=Math.max(.06,Math.min(1.45,ph-(e.clientY-p.y)*.006))}ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});draw()});
// keep drifting a little after a flick, then settle
const glide=()=>{if(Math.abs(vx)+Math.abs(vy)<.2)return;vx*=.9;vy*=.9;
  if(curView==="eye"){yaw-=vx*.005;pitch=Math.max(-.7,Math.min(.5,pitch+vy*.004))}else{th-=vx*.008;ph=Math.max(.06,Math.min(1.45,ph-vy*.006))}draw();anim=requestAnimationFrame(glide)};
const end=e=>{ptrs.delete(e.pointerId);if(!ptrs.size){fig.style.cursor="grab";if(performance.now()-lastMove<60&&!matchMedia("(prefers-reduced-motion: reduce)").matches)anim=requestAnimationFrame(glide);else{vx=vy=0}}};fig.addEventListener("pointerup",end);fig.addEventListener("pointercancel",end);
fig.addEventListener("wheel",e=>{e.preventDefault();rad=Math.max(8,Math.min(90,rad*(1+e.deltaY*.001)));draw()},{passive:false});
function highlight(key,on){const gs=groups[key]||groups[key.split("#")[0]]||[];
  gs.forEach(g=>g.traverse(o=>{if(!o.isMesh)return;if(on){if(!o.userData.m){o.userData.m=o.material;o.material=o.material.clone();o.material.emissive=lin("#d9b45a");o.material.emissiveIntensity=.6}}else if(o.userData.m){o.material=o.userData.m;o.userData.m=null}}));draw()}


  let roomRef={};
  const buildAsync=(d,hall)=>new Promise((res,rej)=>setTimeout(()=>{try{roomRef=d.rt;build(d,hall);res()}catch(e){rej(e)}},30));
  return {snapshot(){draw();return cv.toDataURL("image/png")},build:buildAsync,setView,highlight,quality:()=>Q,setQuality(q){Q=q;applyQuality();lastSize="";draw()},dispose(){ro.disconnect();composer?.dispose();pmrem.dispose();R.dispose()}};
}
