// Builds one quadtree node: terrain + skirt, water surface, and (near LODs) scatter props.
const N=32;
function materials(s){const m=s.w.slice(),t=v=>Math.max(0,Math.min(1,v));
  const snow=t((s.h-2600)/800)*(1-s.w[3])*(1-s.w[5]*0.85),beach=s.h<9&&s.water<=0?t((9-s.h)/5):0;
  for(let i=0;i<6;i++)m[i]*=(1-snow)*(1-beach);m[1]+=snow;m[2]+=beach*(1-snow);return m;}
function buildNode(G,ox,oz,size){
  const step=size/N,M=N+3,S=new Array(M*M);
  for(let j=0;j<M;j++)for(let i=0;i<M;i++)S[j*M+i]=G.sample(ox+(i-1)*step,oz+(j-1)*step);
  const at=(i,j)=>S[(j+1)*M+i+1];
  const V=[],I=[],Wv=[];let minY=1e9,maxY=-1e9;
  const NONE=[0,0,0,0,0,0];const push=(x,y,z,n,c,e,m=NONE)=>(V.push(x,y,z,n[0],n[1],n[2],c[0],c[1],c[2],e,...m),V.length/16-1);
  const info=[];
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const s=at(i,j);
    const n=[at(i-1,j).h-at(i+1,j).h,2*step,at(i,j-1).h-at(i,j+1).h],l=Math.hypot(...n);for(let k=0;k<3;k++)n[k]/=l;
    const c=G.color(s,Math.min(1,(1-n[1])*3),ox+i*step,oz+j*step);const m=materials(s);info.push({n,c,l:s.lava,m});
    push(i*step,s.h,j*step,n,c,s.lava,m);minY=Math.min(minY,s.h);maxY=Math.max(maxY,s.h);}
  const R=N+1;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*R+i;I.push(a,a+R,a+1,a+1,a+R,a+R+1);}
  const skirt=size*0.03+15, edge=[];
  for(let i=0;i<N;i++)edge.push([i,0]);for(let j=0;j<N;j++)edge.push([N,j]);
  for(let i=N;i>0;i--)edge.push([i,N]);for(let j=N;j>0;j--)edge.push([0,j]);
  const low=edge.map(([i,j])=>{const q=info[j*R+i];return push(i*step,at(i,j).h-skirt,j*step,q.n,q.c,q.l,q.m);});
  edge.forEach(([i,j],k)=>{const m=(k+1)%edge.length,[i2,j2]=edge[m],a=j*R+i,b=j2*R+i2;I.push(a,b,low[k],b,low[m],low[k]);});
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    for(const t of [[[i,j],[i,j+1],[i+1,j]],[[i+1,j],[i,j+1],[i+1,j+1]]]){
      const s=t.map(([a,b])=>at(a,b));const wet=s.filter(q=>q.water>q.h||(q.h<0));
      if(!wet.length)continue;const level=Math.max(...wet.map(q=>q.water));
      t.forEach(([a,b],k)=>Wv.push(a*step,level,b*step,level-s[k].h,s[k].frozen?1:0));}}
  // scatter: fixed grid, so trees and rocks never move between visits. 9 floats kinds x [x,y,z,scale,rot,tint]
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
  return {v:new Float32Array(V),i:new Uint32Array(I),w:new Float32Array(Wv),inst:inst.map(a=>a.length?new Float32Array(a):null),minY,maxY};
}
