"use strict";
const G=makeWorld(WORLD), $=id=>document.getElementById(id);
const cv=$("c"), gl=cv.getContext("webgl2",{antialias:true});
if(!gl){$("hud").textContent="This device does not support WebGL2.";throw 0;}
const COMMON=`#version 300 es
precision highp float; uniform mat4 vp; uniform vec3 off,sun,fogCol; uniform float fogK,time; uniform vec3 camMod;
float logz(float w){return log2(max(1e-6,1.0+w))/log2(1.0+2.0e7);}`;
function prog(vs,fs){const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const h=gl.createShader(t);gl.shaderSource(h,COMMON+s);gl.compileShader(h);
  if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  const u={};for(const n of ["vp","off","sun","fogCol","fogK","time","right","up","fwd","camMod"])u[n]=gl.getUniformLocation(p,n);return {p,u};}
const SKY=`vec3 sky(vec3 d){float t=clamp(d.y,0.0,1.0);vec3 c=mix(fogCol,vec3(0.22,0.47,0.86),pow(t,0.55));
 return c+vec3(1.0,0.85,0.55)*pow(max(dot(d,sun),0.0),400.0);}`;
const FOG=`vec3 fog(vec3 c,vec3 p){float d=length(p);return mix(fogCol,c,exp(-d*fogK));}`;
const land=prog(`layout(location=0)in vec3 a;layout(location=1)in vec3 n;layout(location=2)in vec4 c;layout(location=3)in vec3 ma;layout(location=4)in vec3 mb;layout(location=5)in vec4 ip;layout(location=6)in vec2 ir;
out vec3 P,Nn,A,B;out vec4 C;out float W;void main(){float cs=cos(ir.x),sn=sin(ir.x);mat3 rot=mat3(cs,0,sn, 0,1,0, -sn,0,cs);
 P=rot*a*ip.w+ip.xyz+off;Nn=rot*n;C=vec4(c.rgb*(1.0+ir.y),c.a);A=ma;B=mb;gl_Position=vp*vec4(P,1);W=gl_Position.w;}`,
`in vec3 P,Nn,A,B;in vec4 C;in float W;out vec4 o;${FOG}
float h2(vec2 p){p=mod(p,512.0);vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.0),f.x),f.y);}
// noise at s cells per metre (multiple of 1/8), fading to 0 before it can shimmer
float tx(vec2 g,float s,float px){return (vn(g*s)-0.5)*(1.0-smoothstep(0.25,0.8,px*s));}
void main(){vec3 n=normalize(Nn);vec2 g=P.xz+camMod.xz;float px=max(length(fwidth(P.xz)),1e-4);
 vec3 col=C.rgb;float bump=0.0,spark=0.0;
 float ground=dot(A,vec3(1))+dot(B,vec3(1));
 if(ground>0.01){
  float big=tx(g,0.125,px),mid=tx(g,0.5,px),fine=tx(g,2.0,px),grain=tx(g,8.0,px);
  float warp=vn(g*0.125)*6.0;
  vec3 m=vec3(0);
  // grass: clumps, blades, scattered flowers
  float blade=tx(vec2(g.x*2.0,g.y*0.5)+warp,4.0,px);
  vec3 grass=col*(1.0+big*0.35+mid*0.30+blade*0.35+fine*0.20);
  grass*=0.9;grass=mix(grass,grass*vec3(1.22,1.12,0.65),smoothstep(0.08,0.35,big));
  grass=mix(grass,vec3(1.0,0.92,0.55),step(0.95,h2(floor(g*4.0)))*(1.0-smoothstep(0.12,0.24,length(fract(g*4.0)-0.5)))*(1.0-smoothstep(0.05,0.25,px))*step(0.1,mid));
  // snow: soft drifts, blue hollows, sparkle
  vec3 snow=mix(col*vec3(0.86,0.92,1.06),col*1.06,smoothstep(-0.3,0.3,big+mid*0.4))*(1.0+grain*0.08);
  spark=A.y*step(0.99,h2(floor(g*8.0)))*(1.0-smoothstep(0.1,0.3,length(fract(g*8.0)-0.5)))*(1.0-smoothstep(0.02,0.12,px));
  // sand: wind ripples
  float fadeR=1.0-smoothstep(0.15,0.55,px);
  float rip=sin((g.x*128.0+g.y*32.0)*6.2831853/256.0+warp*1.7)*fadeR;
  vec3 sand=col*(1.0+rip*0.11+big*0.14+grain*0.20);
  // ash and basalt: cracked plates
  float crack=(1.0-smoothstep(0.02,0.09,abs(vn(g*0.5+warp*0.3)-0.5)))*(1.0-smoothstep(0.15,0.6,px));
  vec3 ash=col*(1.0+big*0.45+mid*0.35+grain*0.45)*(1.0-crack*0.55);
  // forest floor: moss patches and fallen leaves
  vec3 forest=col*(1.0+big*0.5+mid*0.4+fine*0.25);
  forest=mix(forest,vec3(0.30,0.20,0.10),smoothstep(0.05,0.30,tx(g+37.0,0.5,px)));
  forest=mix(forest,vec3(0.62,0.34,0.62),step(0.96,h2(floor(g*3.0)))*(1.0-smoothstep(0.1,0.22,length(fract(g*3.0)-0.5)))*(1.0-smoothstep(0.08,0.3,px))*0.8);
  // pale stone: worn slabs
  float seam=(1.0-smoothstep(0.015,0.07,abs(vn(g*0.125+warp*0.2)-0.5)))*(1.0-smoothstep(0.6,2.5,px));
  vec3 stone=col*(1.0+mid*0.22+grain*0.25)*(1.0-seam*0.3);
  vec3 mat=(grass*A.x+snow*A.y+sand*A.z+ash*B.x+forest*B.y+stone*B.z)/ground;
  // cliffs: horizontal rock strata
  float steep=smoothstep(0.12,0.38,1.0-n.y)*(1.0-A.y*0.6);
  float yy=P.y+camMod.y+vn(g*0.125)*5.0,py=fwidth(P.y);
  float band=(vn(vec2(yy*0.25,3.0))-0.5)*(1.0-smoothstep(1.0,4.0,py))+(vn(vec2(yy*0.03125,9.0))-0.5)*(1.0-smoothstep(8.0,32.0,py));
  vec3 rock=col*(1.0+band*0.55+mid*0.20+grain*0.20);
  col=mix(mat,rock,steep);
  bump=(mid*0.5+fine*0.15)*(B.x+B.z+steep)+rip*A.z*0.05+mid*A.x*0.2+big*A.y*0.6-crack*B.x*0.1;
 }
 if(A.x<-0.5){vec2 uv=B.xy;
  if(A.x<-2.5){ // rock: grain, veins and moss on top
   float m=tx(g+vec2(P.y*0.7),2.0,px),k=tx(g+vec2(P.y),8.0,px),vein=1.0-smoothstep(0.02,0.07,abs(vn((g+vec2(P.y*1.3))*0.5)-0.5));
   col*=1.0+m*0.45+k*0.3-vein*0.3*(1.0-smoothstep(0.1,0.4,px));
   col=mix(col,col*vec3(0.75,1.15,0.6),smoothstep(0.55,0.9,n.y)*smoothstep(0.0,0.3,tx(g,0.5,px)));}
  else if(A.x<-1.5){ // leaf: pointed outline, midrib and side veins
   float x=abs(uv.x-0.5)*2.0;if(x>sin(uv.y*3.14159)*0.95+0.04)discard;
   float fine=1.0-smoothstep(0.02,0.09,px);
   float rib=(1.0-smoothstep(0.04,0.14,x))+(1.0-smoothstep(0.05,0.2,abs(fract(uv.y*5.0-x*1.6)-0.5)))*0.5;
   col*=(0.82+0.35*uv.y)*(1.0+rib*0.35*fine);}
  else{ // bark: vertical wood veins and knots
   float a=uv.x*6.2831853,w=vn(vec2(uv.y*1.5,cos(a)*3.0))*2.5;
   float line=sin(a*9.0+w*2.5+uv.y*0.7),fine=1.0-smoothstep(0.02,0.15,px);
   col*=1.0+(smoothstep(0.2,0.9,line)*0.35-0.2+(vn(vec2(cos(a)*8.0+sin(a)*5.0,uv.y*6.0))-0.5)*0.4)*fine;}
 }
 // relief from the screen-space slope of the bump height
 vec3 dx=dFdx(P),dy=dFdy(P);float hx=dFdx(bump),hy=dFdy(bump);
 vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);
 if(abs(det)>1e-7&&length(P)<400.0)n=normalize(abs(det)*n-sign(det)*(hx*r1+hy*r2)*0.8);
 if(A.x<-1.5&&A.x>-2.5&&dot(n,-P)<0.0)n=normalize(n+vec3(0,0.8,0));
 float d=max(dot(n,sun),0.0),toon=mix(d,smoothstep(0.15,0.55,d),0.55);
 vec3 amb=mix(vec3(0.30,0.27,0.33),vec3(0.48,0.58,0.76),n.y*0.5+0.5);
 vec3 lit=col*(amb+vec3(1.0,0.93,0.78)*toon*0.85)+spark*0.6;lit=mix(lit,C.rgb*1.3,C.a);
 o=vec4(fog(lit,P),1);gl_FragDepth=logz(W);}`);
const water=prog(`layout(location=0)in vec3 a;layout(location=1)in vec2 d;out vec3 P;out vec2 D;out float W;
void main(){P=a+off;D=d;gl_Position=vp*vec4(P,1);W=gl_Position.w;}`,
`in vec3 P;in vec2 D;in float W;out vec4 o;${SKY}${FOG}void main(){if(D.x<0.0)discard;
 vec3 v=normalize(P);float dist=length(P),k=exp(-dist/2500.0)*(1.0-D.y);
 vec3 n=normalize(vec3(sin(P.x*0.11+time*1.3)+sin((P.x+P.z)*0.043-time),18.0/max(k,0.02),cos(P.z*0.13+time*1.1)));
 vec3 r=reflect(v,n);r.y=abs(r.y);float fr=0.08+0.92*pow(1.0-max(dot(-v,n),0.0),4.0);
 vec3 base=mix(vec3(0.16,0.66,0.68),vec3(0.03,0.19,0.42),clamp(D.x/90.0,0.0,1.0));
 if(D.y>0.5)base=vec3(0.72,0.87,0.95);
 vec3 col=mix(base,sky(r),fr*0.75)+vec3(1.0,0.9,0.7)*pow(max(dot(r,sun),0.0),90.0)*0.6;
 col+=0.3*(1.0-smoothstep(0.0,1.5,D.x))*(1.0-D.y);
 o=vec4(fog(col,P),mix(clamp(0.55+D.x/15.0+fr,0.0,1.0),1.0,D.y));gl_FragDepth=logz(W);}`);
const skyP=prog(`out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.0-1.0;gl_Position=vec4(q,0,1);}`,
`in vec2 q;out vec4 o;uniform vec3 right,up,fwd;${SKY}void main(){o=vec4(sky(normalize(fwd+right*q.x+up*q.y)),1);gl_FragDepth=0.99999;}`);

function mesh(v,i,stride,attrs){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const bufs=[gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER,bufs[0]);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
  attrs.forEach(([loc,n,o])=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,stride*4,o*4);});
  if(i){bufs.push(gl.createBuffer());gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bufs[1]);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,i,gl.STATIC_DRAW);}
  gl.bindVertexArray(null);return {vao,bufs,n:i?i.length:v.length/stride,bytes:v.byteLength+(i?i.byteLength:0)};}
function free(m){if(!m)return;gl.deleteVertexArray(m.vao);m.bufs.forEach(b=>gl.deleteBuffer(b));}

// ---- streaming: quadtree over the whole world, 256 m leaves up to 1,048 km roots ----
const LEAF=256,LEVELS=12,ROOT=LEAF<<LEVELS,CAP=520,SPLIT=1.5;
const cache=new Map();let frame=0,bytes=0,inflight=0,want=[],workers=[];
const key=(l,x,z)=>l+":"+x+":"+z;
function accept(k,d){const e=cache.get(k);inflight--;if(!e)return;
  e.land=mesh(d.v,d.i,16,[[0,3,0],[1,3,3],[2,4,6],[3,3,10],[4,3,13]]);e.water=d.w.length?mesh(d.w,null,5,[[0,3,0],[1,2,3]]):null;
  e.inst=d.inst.map(a=>{if(!a)return null;const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);return {b,n:a.length/6};});e.minY=d.minY;e.maxY=d.maxY;e.ready=true;bytes+=e.land.bytes+(e.water?e.water.bytes:0);}
try{const src=$("lib").textContent+`;let G;onmessage=e=>{const m=e.data;if(m.world){G=makeWorld(m.world);return;}
 const d=buildNode(G,m.ox,m.oz,m.size);postMessage({k:m.k,d},[d.v.buffer,d.i.buffer,d.w.buffer,...d.inst.filter(a=>a).map(a=>a.buffer)]);};`;
  const url=URL.createObjectURL(new Blob([src],{type:"text/javascript"}));
  for(let i=0;i<Math.max(1,Math.min(3,(navigator.hardwareConcurrency||4)-1));i++){const w=new Worker(url);
    w.postMessage({world:WORLD});w.busy=0;w.onmessage=e=>{w.busy--;accept(e.data.k,e.data.d);};
    w.onerror=()=>{workers=[];cache.forEach((e,k)=>{if(!e.ready)cache.delete(k);});inflight=0;};workers.push(w);}
}catch(e){workers=[];}
function entry(l,x,z){const k=key(l,x,z);let e=cache.get(k);
  if(!e){const size=LEAF<<l;e={k,l,x,z,size,ox:-WORLD.width/2+x*size,oz:-WORLD.depth/2+z*size,ready:false,sent:false,minY:-1200,maxY:8000,used:0};cache.set(k,e);}
  e.used=frame;return e;}
const cam={x:0,y:9000,z:0,yaw:0,pitch:-0.3};
function distTo(e){const dx=Math.max(e.ox-cam.x,0,cam.x-e.ox-e.size),dz=Math.max(e.oz-cam.z,0,cam.z-e.oz-e.size),
  dy=Math.max(e.minY-cam.y,0,cam.y-e.maxY);return Math.hypot(dx,dy,dz);}
function request(e,d){if(!e.ready&&!e.sent)want.push([d,e]);}
function select(e,out){const d=distTo(e);
  if(e.l>0&&d<e.size*SPLIT){const kids=[];for(let j=0;j<2;j++)for(let i=0;i<2;i++)kids.push(entry(e.l-1,e.x*2+i,e.z*2+j));
    if(kids.every(k=>k.ready)){kids.forEach(k=>select(k,out));return;}
    kids.forEach(k=>request(k,distTo(k)));}
  if(e.ready)out.push(e);else request(e,d);}
function pump(){want.sort((a,b)=>a[0]-b[0]);
  if(!workers.length){const t=performance.now();for(const [,e] of want){e.sent=true;inflight++;accept(e.k,buildNode(G,e.ox,e.oz,e.size));if(performance.now()-t>12)break;}return;}
  for(const [,e] of want){const w=workers.reduce((a,b)=>b.busy<a.busy?b:a);if(w.busy>=2)break;
    e.sent=true;w.busy++;inflight++;w.postMessage({k:e.k,ox:e.ox,oz:e.oz,size:e.size});}}
function evict(){if(cache.size<=CAP)return;
  const old=[...cache.values()].filter(e=>e.used<frame-30&&e.l<LEVELS&&(e.ready||!e.sent)).sort((a,b)=>a.used-b.used);
  for(const e of old.slice(0,cache.size-CAP)){if(e.ready)bytes-=e.land.bytes+(e.water?e.water.bytes:0);free(e.land);free(e.water);(e.inst||[]).forEach(q=>q&&gl.deleteBuffer(q.b));cache.delete(e.k);}}

// ---- floating islands of Aetherion (fixed, seeded) ----
const islands=[];for(let n=0;n<70;n++){const r=i=>G.hash(n*31+i,i*17+n);
  const spread=n<12?9000:90000,x=WORLD.islands_center[0]+(r(1)-0.5)*spread,z=WORLD.islands_center[1]+(r(2)-0.5)*spread,
  R=150+r(3)*r(3)*900,y=Math.max(G.sample(x,z).h,0)+700+r(4)*1700,V=[],I=[],S=14;
  const ring=(rad,h,c,ny)=>{const b=V.length/16;for(let a=0;a<S;a++){const t=a/S*6.2832,j=0.8+0.35*G.hash(n,a);
    V.push(Math.cos(t)*rad*j,h,Math.sin(t)*rad*j,Math.cos(t)*(1-Math.abs(ny)),ny,Math.sin(t)*(1-Math.abs(ny)),...c,0,...(ny>0.8?[1,0,0,0,0,0]:[0,0,0,0,0,1]));}return b;};
  const rings=[ring(0.01,R*0.12,[0.36,0.66,0.30],1),ring(R,0,[0.42,0.70,0.32],0.85),ring(R*0.92,-R*0.18,[0.52,0.46,0.55],0.1),
    ring(R*0.45,-R*0.8,[0.40,0.34,0.46],-0.3),ring(0.01,-R*1.35,[0.30,0.25,0.38],-1)];
  for(let q=0;q<4;q++)for(let a=0;a<S;a++){const p=rings[q]+a,p2=rings[q]+(a+1)%S,c=rings[q+1]+a,c2=rings[q+1]+(a+1)%S;I.push(p,p2,c,p2,c2,c);}
  islands.push({x,y,z,m:mesh(new Float32Array(V),new Uint32Array(I),16,[[0,3,0],[1,3,3],[2,4,6],[3,3,10],[4,3,13]])});}

// ---- trees and rocks: two detail levels per kind, instanced per chunk ----
const B16=[[0,3,0],[1,3,3],[2,4,6],[3,3,10],[4,3,13]];
const models=[1,0].map(near=>Array.from({length:9},(_,k)=>{const m=makeModel(k,near===1);return mesh(m.v,m.i,16,B16);}));
function scatter(u,vis){let trees=0;for(const e of vis){if(!e.inst)continue;const d=distTo(e);if(d>700*quality)continue;
  const set=models[d<100*quality?0:1];gl.uniform3f(u.off,e.ox-cam.x,-cam.y,e.oz-cam.z);
  e.inst.forEach((q,k)=>{if(!q)return;const m=set[k];gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,q.b);
    for(const [loc,n,o] of [[5,4,0],[6,2,16]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,24,o);gl.vertexAttribDivisor(loc,1);}
    gl.drawElementsInstanced(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0,q.n);trees+=q.n;});}
  return trees;}

// ---- movement ----
let walk=false,speed=1,auto=null,lift=0;const keys={},stick={x:0,y:0};
function ground(){const s=G.sample(cam.x,cam.z);return {s,h:Math.max(s.h,s.water,0)};}
function goto(x,z,alt,yaw,pitch){auto=null;cam.x=x;cam.z=z;cam.yaw=yaw||0;cam.pitch=pitch===undefined?-0.25:pitch;
  cam.y=Math.max(G.sample(x,z).h,0)+alt;}
const BORDERS=[["verdania","frostheim"],["frostheim","aetherion"],["aetherion","ignivar"],["ignivar","sylvaris"],["sylvaris","solhara"],["solhara","verdania"]];
let border=0;
function crossBorder(){const [a,b]=BORDERS[border++%6],p=WORLD.viewpoints[a],q=WORLD.viewpoints[b],ia=IDS.indexOf(a),ib=IDS.indexOf(b);
  let lo=0,hi=1;for(let n=0;n<30;n++){const t=(lo+hi)/2,w=G.weights(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t);if(w[ia]>w[ib])lo=t;else hi=t;}
  const dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l,x=p[0]+dx*lo-ux*45000,z=p[1]+dz*lo-uz*45000;
  goto(x,z,6000,Math.atan2(ux,-uz),-0.28);walk=false;auto={ux,uz,v:1500,left:90000,label:a+" → "+b};ui();}
function move(dt){
  const f=(keys.w?1:0)-(keys.s?1:0)-stick.y,r=(keys.d?1:0)-(keys.a?1:0)+stick.x,u=(keys.e?1:0)-(keys.q?1:0)+lift;
  if(auto&&(f||r||u))auto=null;
  const g=ground().h,agl=Math.max(cam.y-g,2);
  const v=(walk?8:Math.min(60000,30+agl*0.8))*speed*(keys.shift?5:1);
  const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);
  if(auto){cam.x+=auto.ux*auto.v*dt;cam.z+=auto.uz*auto.v*dt;auto.left-=auto.v*dt;
    cam.y+=(Math.max(ground().h+3500,6000)-cam.y)*Math.min(1,dt);if(auto.left<0)auto=null;}
  else{cam.x+=(sy*f+cy*r)*v*dt;cam.z+=(-cy*f+sy*r)*v*dt;cam.y+=u*v*dt;}
  cam.x=Math.max(-3.2e6,Math.min(3.2e6,cam.x));cam.z=Math.max(-2.2e6,Math.min(2.2e6,cam.z));
  const h=ground().h;cam.y=walk?h+1.8:Math.max(h+3,Math.min(8e6,cam.y));}

// ---- input ----
const look={},move1={};
cv.addEventListener("pointerdown",e=>{cv.setPointerCapture(e.pointerId);
  if(e.pointerType==="touch"&&e.clientX<innerWidth/2&&move1.id===undefined){move1.id=e.pointerId;move1.x=e.clientX;move1.y=e.clientY;}
  else{look.id=e.pointerId;look.x=e.clientX;look.y=e.clientY;}});
cv.addEventListener("pointermove",e=>{
  if(e.pointerId===move1.id){const c=v=>Math.max(-1,Math.min(1,v/60));stick.x=c(e.clientX-move1.x);stick.y=c(e.clientY-move1.y);}
  else if(e.pointerId===look.id){cam.yaw+=(e.clientX-look.x)*0.005;cam.pitch=Math.max(-1.5,Math.min(1.5,cam.pitch-(e.clientY-look.y)*0.005));look.x=e.clientX;look.y=e.clientY;}});
for(const t of ["pointerup","pointercancel"])cv.addEventListener(t,e=>{if(e.pointerId===move1.id){move1.id=undefined;stick.x=stick.y=0;}if(e.pointerId===look.id)look.id=undefined;});
onkeydown=e=>keys[e.key.toLowerCase()]=1;onkeyup=e=>keys[e.key.toLowerCase()]=0;
function ui(){$("walk").textContent=walk?"Walking":"Flying";$("speed").textContent="Speed ×"+speed;}
$("walk").onclick=()=>{walk=!walk;auto=null;if(!walk)cam.y+=60;ui();};
$("speed").onclick=()=>{speed=speed===1?5:speed===5?25:1;ui();};
for(const [id,v] of [["upb",1],["dnb",-1]]){$(id).onpointerdown=()=>{lift=v;walk=false;ui();};$(id).onpointerup=$(id).onpointerleave=$(id).onpointercancel=()=>lift=0;}
$("tour").onclick=crossBorder;
$("map").onclick=()=>{walk=false;ui();goto(0,0,7.6e6,0,-1.5);cam.y=7.6e6;};
IDS.forEach(id=>{const b=document.createElement("button");b.textContent=id[0].toUpperCase()+id.slice(1);
  b.onclick=()=>{const p=WORLD.viewpoints[id];walk=false;ui();
    if(id==="aetherion"){const c=WORLD.islands_center;goto(c[0],c[1]+8500,3200,0,-0.15);}
    else if(id==="ignivar"){const c=WORLD.volcano.p;goto(c[0],c[1]+60000,9000,0,-0.08);}
    else goto(p[0],p[1],1500,0,-0.25);};$("regions").appendChild(b);});

// ---- frame ----
function persp(f,a){const n=1,far=2e7;return [f/a,0,0,0, 0,f,0,0, 0,0,-(far+n)/(far-n),-1, 0,0,-2*far*n/(far-n),0];}
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
let quality=1,qT=0; // 0.45..1, follows the frame rate
let last=performance.now(),fps=60,hudT=0,drawn=0;
function tick(now){const dt=Math.min(0.1,(now-last)/1000);last=now;fps+=(1/Math.max(dt,0.001)-fps)*0.05;frame++;
  move(dt);
  if(now-qT>1500){qT=now;if(fps<32)quality=Math.max(0.45,quality-0.12);else if(fps>42)quality=Math.min(1,quality+0.06);}
  const dpr=Math.min(devicePixelRatio||1,1.5)*(0.55+0.45*quality),W=Math.round(innerWidth*dpr),H=Math.round(innerHeight*dpr);
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  gl.viewport(0,0,W,H);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clear(gl.DEPTH_BUFFER_BIT);
  const asp=W/H,fy=1/Math.tan(Math.max(0.55,asp<1?0.68:0.55)),sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch);
  const R=[cy,0,sy],F=[sy*cp,sp,-cy*cp],U=[-sy*sp,cp,cy*sp];
  const view=[R[0],U[0],-F[0],0, R[1],U[1],-F[1],0, R[2],U[2],-F[2],0, 0,0,0,1],vp=mul(persp(fy,asp),view);
  const sun=[0.45,0.62,0.64],fogK=1/Math.max(45000,cam.y*9);
  const use=p=>{gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.vp,false,vp);gl.uniform3fv(p.u.sun,sun);
    gl.uniform3f(p.u.fogCol,0.70,0.82,0.94);gl.uniform1f(p.u.fogK,fogK);gl.uniform1f(p.u.time,(now/1000)%1000);gl.uniform3f(p.u.camMod,((cam.x%4096)+4096)%4096,cam.y,((cam.z%4096)+4096)%4096);return p.u;};
  let u=use(skyP);gl.uniform3f(u.right,R[0]*asp/fy,0,R[2]*asp/fy);gl.uniform3f(u.up,U[0]/fy,U[1]/fy,U[2]/fy);gl.uniform3fv(u.fwd,F);gl.drawArrays(gl.TRIANGLES,0,3);
  want=[];const list=[];
  for(let z=0;z<4;z++)for(let x=0;x<6;x++){const e=entry(LEVELS,x,z);select(e,list);}
  pump();
  // cull nodes behind the camera
  const vis=list.filter(e=>{const x=e.ox+e.size/2-cam.x,y=(e.minY+e.maxY)/2-cam.y,z=e.oz+e.size/2-cam.z,
    r=Math.hypot(e.size*0.71,(e.maxY-e.minY)/2);return x*F[0]+y*F[1]+z*F[2]>-r;});
  u=use(land);for(const e of vis){gl.uniform3f(u.off,e.ox-cam.x,-cam.y,e.oz-cam.z);gl.bindVertexArray(e.land.vao);gl.drawElements(gl.TRIANGLES,e.land.n,gl.UNSIGNED_INT,0);}
  const props=scatter(u,vis);
  for(const i of islands){if(Math.hypot(i.x-cam.x,i.z-cam.z)>250000)continue;gl.uniform3f(u.off,i.x-cam.x,i.y-cam.y,i.z-cam.z);gl.bindVertexArray(i.m.vao);gl.drawElements(gl.TRIANGLES,i.m.n,gl.UNSIGNED_INT,0);}
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  u=use(water);for(const e of vis)if(e.water){gl.uniform3f(u.off,e.ox-cam.x,-cam.y,e.oz-cam.z);gl.bindVertexArray(e.water.vao);gl.drawArrays(gl.TRIANGLES,0,e.water.n);}
  gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);drawn=vis.length;evict();
  if(now-hudT>250){hudT=now;const g=ground(),w=g.s.w.map((v,i)=>[v,IDS[i]]).sort((a,b)=>b[0]-a[0]);
    $("hud").textContent=`${w[0][1].toUpperCase()} ${Math.round(w[0][0]*100)}%`+(w[1][0]>0.03?` · ${w[1][1]} ${Math.round(w[1][0]*100)}%`:"")+
      `\nX ${(cam.x/1000).toFixed(2)} km  Z ${(cam.z/1000).toFixed(2)} km\nHeight ${Math.round(cam.y-g.h)} m above ground`+
      `\n${Math.round(fps)} fps · quality ${Math.round(quality*100)}% · ${drawn} chunks drawn · ${cache.size} cached · ${props} trees/rocks · ${(bytes/1048576).toFixed(0)} MB · ${inflight} loading`+
      (auto?`\nCrossing ${auto.label}`:"");}
  window.STATE={drawn,cached:cache.size,inflight,want:want.length,bytes,workers:workers.length};
  requestAnimationFrame(tick);}
window.API={goto,cam,crossBorder,setWalk:v=>{walk=v;ui();}};
goto(WORLD.viewpoints.verdania[0],WORLD.viewpoints.verdania[1],1500,0.3,-0.25);ui();requestAnimationFrame(tick);
