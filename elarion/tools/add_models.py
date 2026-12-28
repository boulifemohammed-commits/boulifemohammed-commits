def sub(f,a,b):
    s=open(f).read(); assert a in s,(f,a); open(f,"w").write(s.replace(a,b,1))
f="web/mesher.js"
s=open(f).read(); a=s.index("  // props: fixed 24 m grid"); b=s.index("  return {v:new Float32Array(V)")
s=s[:a]+r"""  // scatter: fixed grid, so trees and rocks never move between visits. 9 floats kinds x [x,y,z,scale,rot,tint]
  const inst=[[],[],[],[],[],[],[],[],[]];
  if(size<=1024){const cell=13;
    for(let cz=Math.ceil(oz/cell);cz*cell<oz+size;cz++)for(let cx=Math.ceil(ox/cell);cx*cell<ox+size;cx++){
      const r=G.hash(cx*7+1,cz*13+5);if(r>0.5)continue;
      const x=cx*cell+(G.hash(cx,cz)-0.5)*cell,z=cz*cell+(G.hash(cz,cx)-0.5)*cell;
      const s=G.sample(x,z);if(s.h<6||s.water>s.h-1||s.lava>0.1)continue;
      let k=0;for(let q=1;q<6;q++)if(s.w[q]>s.w[k])k=q;
      const trees=[0.20,0.12,0.015,0.04,0.36,0.08][k],rocks=[0.03,0.06,0.04,0.12,0.04,0.09][k],pick=G.hash(cx,cz*9);
      let kind,sz=0.7+G.hash(cx*3,cz*5)*0.7;
      if(r<trees) kind=[0,1,4,3,pick<0.2?5:2,pick<0.5?5:0][k];
      else if(r<trees+rocks){kind=[6,6,7,8,6,6][k];sz=0.4+Math.pow(G.hash(cx*11,cz),3)*3.2;}
      else continue;
      if(k===4&&kind<6)sz*=1.7;
      inst[kind].push(x-ox,s.h,z-oz,sz,G.hash(cz*5,cx)*6.2832,(G.hash(cx*5,cz*3)-0.5)*0.35);
      maxY=Math.max(maxY,s.h+14*sz);}}
"""+s[b:]
s=s.replace("return {v:new Float32Array(V),i:new Uint32Array(I),w:new Float32Array(Wv),minY,maxY};",
 "return {v:new Float32Array(V),i:new Uint32Array(I),w:new Float32Array(Wv),inst:inst.map(a=>a.length?new Float32Array(a):null),minY,maxY};")
open(f,"w").write(s)
f="web/app.js"
# vertex shader: instance transform (defaults (0,0,0,1) leave terrain untouched)
sub(f,"layout(location=4)in vec3 mb;\nout","layout(location=4)in vec3 mb;layout(location=5)in vec4 ip;layout(location=6)in vec2 ir;\nout")
sub(f,"void main(){P=a+off;Nn=n;C=c;","void main(){float cs=cos(ir.x),sn=sin(ir.x);mat3 rot=mat3(cs,0,sn, 0,1,0, -sn,0,cs);\n P=rot*a*ip.w+ip.xyz+off;Nn=rot*n;C=vec4(c.rgb*(1.0+ir.y),c.a);")
# fragment shader: bark grain, leaf shape and veins, rock cracks
sub(f," // relief from the screen-space slope", r""" if(A.x<-0.5){vec2 uv=B.xy;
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
 // relief from the screen-space slope""")
sub(f,"float d=max(dot(n,sun),0.0),toon","if(A.x<-1.5&&A.x>-2.5&&dot(n,-P)<0.0)n=normalize(n+vec3(0,0.8,0));\n float d=max(dot(n,sun),0.0),toon")
# upload instances
sub(f,"e.minY=d.minY;","e.inst=d.inst.map(a=>{if(!a)return null;const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);return {b,n:a.length/6};});e.minY=d.minY;")
sub(f,"postMessage({k:m.k,d},[d.v.buffer,d.i.buffer,d.w.buffer]);","postMessage({k:m.k,d},[d.v.buffer,d.i.buffer,d.w.buffer,...d.inst.filter(a=>a).map(a=>a.buffer)]);")
sub(f,"free(e.land);free(e.water);","free(e.land);free(e.water);(e.inst||[]).forEach(q=>q&&gl.deleteBuffer(q.b));")
sub(f,"// ---- movement ----","""// ---- trees and rocks: two detail levels per kind, instanced per chunk ----
const B16=[[0,3,0],[1,3,3],[2,4,6],[3,3,10],[4,3,13]];
const models=[1,0].map(near=>Array.from({length:9},(_,k)=>{const m=makeModel(k,near===1);return mesh(m.v,m.i,16,B16);}));
function scatter(u,vis){let trees=0;for(const e of vis){if(!e.inst)continue;const d=distTo(e);if(d>1100)continue;
  const set=models[d<110?0:1];gl.uniform3f(u.off,e.ox-cam.x,-cam.y,e.oz-cam.z);
  e.inst.forEach((q,k)=>{if(!q)return;const m=set[k];gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,q.b);
    for(const [loc,n,o] of [[5,4,0],[6,2,16]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,24,o);gl.vertexAttribDivisor(loc,1);}
    gl.drawElementsInstanced(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0,q.n);trees+=q.n;});}
  return trees;}

// ---- movement ----""")
sub(f,"for(const i of islands){","const props=scatter(u,vis);\n  for(const i of islands){")
sub(f,"cached · ${","cached · ${props} trees/rocks · ${")
sub("tools/build_web.py",'{rd("web/app.js")}','{rd("web/models.js")}\n{rd("web/app.js")}')
