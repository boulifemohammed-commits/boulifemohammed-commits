// Renders heightmap + biome overview PNGs from the real generator: node tools/preview.js
const fs=require("fs"),path=require("path");const sharp=require("sharp");
const {makeWorld}=require("../web/worldgen.js");
const W=require("../data/world.json"),G=makeWorld(W);
const nx=900,nz=600,H=new Float64Array(nx*nz),S=[];
const t=Date.now();
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=(i/nx-0.5)*W.width,z=(j/nz-0.5)*W.depth;const s=G.sample(x,z);H[j*nx+i]=s.h;S.push([s,x,z]);}
const hm=Buffer.alloc(nx*nz),bm=Buffer.alloc(nx*nz*3),dx=W.width/nx;
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,[s,x,z]=S[k];
  hm[k]=Math.max(0,Math.min(255,(s.h+1500)/9500*255));
  const gx=(H[k+(i<nx-1?1:0)]-H[k-(i?1:0)])/dx,gz=(H[k+(j<nz-1?nx:0)]-H[k-(j?nx:0)])/dx;
  let c=G.color(s,Math.min(1,Math.hypot(gx,gz)*4),x,z),light=Math.max(0.55,Math.min(1.35,1+(gx+gz)*9));
  if(s.water>s.h){c=s.frozen?[0.75,0.88,0.95]:s.h<-200?[0.05,0.2,0.4]:[0.12,0.42,0.65];light=1;}
  for(let q=0;q<3;q++)bm[k*3+q]=Math.max(0,Math.min(255,c[q]*light*255));}
const out=p=>path.join(__dirname,"..","docs",p);
Promise.all([sharp(hm,{raw:{width:nx,height:nz,channels:1}}).png().toFile(out("heightmap.png")),
 sharp(bm,{raw:{width:nx,height:nz,channels:3}}).png().toFile(out("biomes.png"))])
 .then(()=>console.log("done",((Date.now()-t)/(nx*nz)*1000).toFixed(1),"us/sample"));
