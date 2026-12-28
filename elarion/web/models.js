// Tree and rock models, generated once and drawn instanced.
// vertex = pos3 normal3 color4 mat6; mat: [type,0,0,u,v,0] with type -1 bark, -2 leaf, -3 rock.
function makeModel(kind,near){
  let seed=kind*977+13;const R=()=>(seed=(Math.imul(seed,48271)>>>0)%2147483647,seed/2147483647);
  const V=[],I=[];
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const norm=a=>mul(a,1/(Math.hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const vert=(p,n,c,t,u,v)=>(V.push(...p,...n,...c,0,t,0,0,u,v,0),V.length/16-1);
  function limb(a,b,r0,r1,col){const d=norm(add(b,mul(a,-1))),s=norm(cross(d,Math.abs(d[1])>0.9?[1,0,0]:[0,1,0])),t=cross(d,s),
    sides=near?7:4,len=Math.hypot(...add(b,mul(a,-1))),base=V.length/16;
    for(let k=0;k<=sides;k++){const q=k/sides*6.2832,n=add(mul(s,Math.cos(q)),mul(t,Math.sin(q)));
      vert(add(a,mul(n,r0)),n,col,-1,k/sides,0);vert(add(b,mul(n,r1)),n,col,-1,k/sides,len);}
    for(let k=0;k<sides;k++){const i=base+k*2;I.push(i,i+2,i+1,i+1,i+2,i+3);}}
  function leaf(p,dir,len,wid,col,n){const s=norm(cross(dir,[R()-0.5,1,R()-0.5])),e=mul(dir,len),h=mul(s,wid/2),
    k=0.75+R()*0.55,c=col.map(v=>v*k),a=vert(add(p,mul(h,-1)),n,c,-2,0,0),b=vert(add(p,h),n,c,-2,1,0),
    d=vert(add(add(p,e),mul(h,-1)),n,c,-2,0,1),f=vert(add(add(p,e),h),n,c,-2,1,1);I.push(a,b,d,b,f,d);}
  function crown(p,rad,col,count,size,up){for(let i=0;i<count;i++){const q=norm([R()-0.5,R()-0.4,R()-0.5]),o=add(p,mul(q,rad*(0.35+R()*0.65)));
    leaf(o,norm(add(q,[R()-0.5,R()*up-0.3,R()-0.5])),size*(0.8+R()*0.5),size*0.62,col,norm(add(q,[0,0.7,0])));}}
  const bark=[0.36,0.23,0.13];
  if(kind<=2||kind===5){ // broadleaf, magic and blossom trees
    if(kind===1){ // pine: straight trunk, whorls of drooping branches
      limb([0,-0.5,0],[0,11,0],0.32,0.04,[0.30,0.19,0.12]);
      const tiers=near?9:4;for(let t=0;t<tiers;t++){const f=t/tiers,y=2.2+f*8.4,len=3.1*(1-f)+0.5,m=near?6:4;
        for(let k=0;k<m;k++){const q=k/m*6.2832+t*1.3,end=[Math.cos(q)*len,y-len*0.22,Math.sin(q)*len];
          if(near)limb([0,y,0],end,0.08,0.02,bark);
          const cnt=near?7:2;for(let j=0;j<cnt;j++){const u=(j+0.6)/cnt,p=[end[0]*u,y-len*0.22*u,end[2]*u];
            leaf(p,norm([Math.cos(q)+R()-0.5,-0.25,Math.sin(q)+R()-0.5]),near?0.95:len*0.8,near?0.5:len*0.55,[0.11,0.34,0.27],norm([Math.cos(q),1,Math.sin(q)]));}}}
      crown([0,11,0],0.5,[0.12,0.36,0.29],near?18:4,near?0.6:1.2,1.5);
    }else{
      const trunk=kind===2?[0.28,0.20,0.24]:kind===5?[0.34,0.26,0.30]:bark,
        col=kind===0?[0.30,0.60,0.18]:kind===2?[0.09,0.55,0.47]:[0.72,0.40,0.78],top=[0.15,4.2,0.1];
      limb([0,-0.5,0],top,0.5,0.3,trunk);
      if(near)for(let k=0;k<5;k++){const q=k*1.2566+0.4;limb([0,0.6,0],[Math.cos(q)*1.2,-0.15,Math.sin(q)*1.2],0.2,0.04,trunk);}
      const m=near?6:4;for(let k=0;k<m;k++){const q=k/m*6.2832+R(),start=[top[0],2.8+R()*1.6,top[2]],
        end=[Math.cos(q)*(1.8+R()),5+R()*2.4,Math.sin(q)*(1.8+R())];
        limb(start,end,0.2,0.08,trunk);
        if(near){for(let j=0;j<3;j++){const tip=add(end,[(R()-0.5)*2.4,R()*1.5-0.2,(R()-0.5)*2.4]);
          limb(end,tip,0.08,0.02,trunk);crown(tip,0.95,col,17,0.55,1);}}
        else crown(end,0.9,col,7,1.9,1);}
      limb(top,[0,7.4,0],0.25,0.05,trunk);crown([0,7.4,0],1.3,col,near?40:9,near?0.6:2,1);
    }
  }else if(kind===3){ // charred dead tree
    const c=[0.16,0.12,0.11];limb([0,-0.3,0],[0.2,3,0],0.35,0.2,c);limb([0.2,3,0],[-0.2,5.2,0.2],0.2,0.04,c);
    for(let k=0;k<(near?6:3);k++){const q=k*2.4,y=1.6+k*0.5,mid=[Math.cos(q)*1.3,y+0.8,Math.sin(q)*1.3];
      limb([0.1,y,0],mid,0.12,0.06,c);if(near)limb(mid,add(mid,[Math.cos(q+1)*0.8,0.9,Math.sin(q+1)*0.8]),0.06,0.01,c);}
  }else if(kind===4){ // palm with feather fronds
    let p=[0,-0.3,0];const c=[0.48,0.33,0.18];for(let k=0;k<5;k++){const n=[p[0]+0.12*k,p[1]+1.35,0];limb(p,n,0.28-k*0.025,0.3-k*0.03,c);p=n;}
    for(let k=0;k<(near?9:6);k++){const q=k*0.698,d=[Math.cos(q),0,Math.sin(q)];let a=p;const seg=near?5:2;
      for(let j=0;j<seg;j++){const u=(j+1)/seg,b=add(p,[d[0]*3.4*u,1.3*Math.sin(u*2.4)-u*1.2,d[2]*3.4*u]);
        if(near){limb(a,b,0.05,0.02,[0.30,0.45,0.14]);const t=norm(add(b,mul(a,-1))),s=norm(cross(t,[0,1,0]));
          for(let i=0;i<4;i++){const o=add(a,mul(add(b,mul(a,-1)),i/4));
            for(const side of[-1,1])leaf(o,norm(add(add(mul(s,side),mul(t,0.8)),[0,-0.35,0])),0.85,0.2,[0.28,0.56,0.16],[0,1,0]);}}
        else leaf(a,norm(add(b,mul(a,-1))),2,0.9,[0.28,0.56,0.16],[0,1,0]);a=b;}}
  }else{ // faceted boulder: subdivided octahedron, randomly displaced
    const col=kind===6?[0.50,0.50,0.47]:kind===7?[0.72,0.43,0.26]:[0.22,0.19,0.20];
    const X=[[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]];
    let tris=[[0,1,2],[2,1,3],[3,1,5],[5,1,0],[2,4,0],[3,4,2],[5,4,3],[0,4,5]].map(t=>t.map(i=>X[i]));
    for(let s=0;s<(near?3:1);s++)tris=tris.flatMap(([a,b,c])=>{const m=(p,q)=>norm(add(p,q)),ab=m(a,b),bc=m(b,c),ca=m(c,a);
      return [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]];});
    const bump=p=>{const f=1+0.22*Math.sin(p[0]*3.1+kind)*Math.sin(p[1]*2.7+1)+0.16*Math.sin(p[2]*5.3+p[0]*2)+0.07*Math.sin((p[0]+p[1])*11)*Math.sin(p[2]*9);
      return [p[0]*f*1.25,p[1]*f*0.8+0.35,p[2]*f];};
    for(const t of tris){const q=t.map(bump);let n=norm(cross(add(q[1],mul(q[0],-1)),add(q[2],mul(q[0],-1))));
      if(n[0]*q[0][0]+n[1]*(q[0][1]-0.35)+n[2]*q[0][2]<0)n=mul(n,-1);
      const b=q.map(p=>vert(p,n,col,-3,p[0],p[1]));I.push(...b);}
  }
  return {v:new Float32Array(V),i:new Uint32Array(I)};
}
