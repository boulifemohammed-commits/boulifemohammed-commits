// Deterministic terrain: any (x,z) in metres gives the same result at every LOD.
// Mirrored in godot/scripts/world_gen.gd. Change both together.
"use strict";
const IDS = ["verdania","frostheim","solhara","ignivar","sylvaris","aetherion"];
function makeWorld(W) {
  const clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
  function hash(ix,iz){let h=(Math.imul(ix,374761393)+Math.imul(iz,668265263)+W.seed)|0;
    h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
  function noise(x,z){const ix=Math.floor(x),iz=Math.floor(z);let fx=x-ix,fz=z-iz;
    fx=fx*fx*(3-2*fx);fz=fz*fz*(3-2*fz);
    return mix(mix(hash(ix,iz),hash(ix+1,iz),fx),mix(hash(ix,iz+1),hash(ix+1,iz+1),fx),fz)*2-1;}
  function fbm(x,z,wave,oct){let s=0,a=0.5,f=1/wave;for(let i=0;i<oct;i++){s+=a*noise(x*f+i*17.3,z*f-i*9.1);a*=0.5;f*=2.03;}return s;}
  function ridge(x,z,wave,oct){let s=0,a=0.5,f=1/wave;for(let i=0;i<oct;i++){const n=1-Math.abs(noise(x*f+i*31.7,z*f+i*11.9));s+=a*n*n;a*=0.5;f*=2.07;}return s;}
  function segDist(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1];
    const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}
  function coastDist(x,z){const p=W.coast;let d=1e18,inside=false;
    for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i];d=Math.min(d,segDist(x,z,a,b));
      if((b[1]>z)!==(a[1]>z) && x<(a[0]-b[0])*(z-b[1])/(a[1]-b[1])+b[0]) inside=!inside;}
    return inside?d:-d;}
  function weights(x,z){const d=W.regions.map(r=>Math.min(...r.seeds.map(s=>Math.hypot(x-s[0],z-s[1]))));
    const lo=Math.min(...d),w=d.map(v=>Math.exp(-(v-lo)/60000)),sum=w.reduce((a,b)=>a+b);return w.map(v=>v/sum);}
  function riverDist(x,z){let d=1e18;for(const r of W.rivers)for(let i=1;i<r.length;i++)d=Math.min(d,segDist(x,z,r[i-1],r[i]));return d;}
  const baseAt=c=>15+650*smooth(0,700000,c); // rises inland, so rivers drop toward the sea

  // returns {h: ground, water: water surface, w: region weights, frozen, lava}
  function sample(x,z){
    const wx=x+fbm(x,z,220000,3)*90000, wz=z+fbm(x+5e6,z,220000,3)*90000;
    const c=coastDist(x+fbm(x,z,90000,6)*55000, z+fbm(x,z+7e6,90000,6)*55000);
    const w=weights(wx,wz);
    const base=baseAt(Math.max(c,0));
    let rel=0, lava=0;
    if(w[0]>0.002) rel+=w[0]*(fbm(x,z,18000,9)*420+Math.pow(ridge(x,z,60000,7),3)*900+fbm(x,z,5200,6)*520+fbm(x,z,700,4)*25);
    if(w[1]>0.002) rel+=w[1]*(250+Math.pow(ridge(x,z,42000,10),2)*5200+fbm(x,z,6000,6)*160);
    if(w[2]>0.002){const dune=1-Math.abs(noise((x+fbm(x,z,4000,3)*900)/700,z/2600));
      const mesa=smooth(0.12,0.2,fbm(x,z,26000,6));
      rel+=w[2]*(dune*dune*150+fbm(x,z,30000,5)*220+mesa*(420+Math.floor(fbm(x,z,3000,4)*6)*25));}
    if(w[3]>0.002){const v=W.volcano,r=Math.hypot(x-v.p[0],z-v.p[1])/v.radius;
      let cone=v.height*Math.pow(Math.max(0,1-r),2.2); if(r<0.07) cone-=(0.07-r)*30000;
      rel+=w[3]*(cone+Math.pow(ridge(x,z,22000,9),2.5)*2100);
      const crack=1-Math.abs(noise((x+fbm(x,z,9000,4)*4000)/5200,z/5200));
      lava=w[3]*Math.max(smooth(0.955,0.985,crack), 1-smooth(0.05,0.075,r));}
    if(w[4]>0.002) rel+=w[4]*(Math.abs(fbm(x,z,34000,9))*1500+Math.abs(fbm(x,z,6000,6))*750+fbm(x,z,700,4)*35);
    if(w[5]>0.002){const n=fbm(x,z,55000,8)+0.12; // stepped plateaus with cliffs
      rel+=w[5]*(900+smooth(-0.02,0.01,n)*900+smooth(0.14,0.17,n)*1100+fbm(x,z,5000,7)*200);}

    // mountain ranges form natural boundaries where two regions meet, broken by passes
    const second=[...w].sort((a,b)=>b-a)[1];
    if(second>0.05) rel+=smooth(0.1,0.48,second)*smooth(-0.25,0.15,fbm(x,z,70000,3))*(300+Math.pow(ridge(x,z,16000,9),2)*3200);
    const wob=fbm(x,z,25000,5)*9000, rd=riverDist(x+wob,z+fbm(x+3e6,z,25000,5)*9000);
    const valley=smooth(700,26000,rd);
    let h=base+rel*valley*smooth(0,60000,c), water=0, frozen=false;
    if(rd<1400 && c>0){ h=Math.min(h, base-30*(1-smooth(250,900,rd))+smooth(700,1400,rd)*8);
      if(rd<800) water=base-6; }
    for(const l of W.lakes){const d=Math.hypot(x+wob-l.p[0],z-l.p[1]);
      if(d<l.r*1.5){const level=baseAt(Math.max(coastDist(l.p[0],l.p[1]),0))-8;
        h=mix(level-90,h,smooth(l.r*0.6,l.r*1.5,d));
        if(d<l.r*1.25){water=level;frozen=!!l.frozen;}}}
    if(c<0){h=mix(base, -1200+fbm(x,z,40000,6)*300, smooth(0,45000,-c));water=0;}
    else if(c<2500) h=mix(2,h,smooth(300,2500,c)); // beaches
    return {h,water,w,frozen,lava};
  }

  const COL=[[0.30,0.55,0.20],[0.74,0.81,0.90],[0.89,0.69,0.36],[0.17,0.14,0.15],[0.10,0.37,0.27],[0.50,0.55,0.62]];
  const ROCK=[[0.45,0.44,0.38],[0.40,0.48,0.62],[0.70,0.40,0.24],[0.24,0.18,0.18],[0.27,0.31,0.30],[0.47,0.43,0.55]];
  function color(s,slope,x,z){const out=[0,0,0];const rock=smooth(0.35,0.8,slope);
    for(let i=0;i<6;i++)for(let k=0;k<3;k++)out[k]+=s.w[i]*mix(COL[i][k],ROCK[i][k],rock);
    const snow=smooth(2600,3400,s.h)*(1-s.w[3])*(1-s.w[5]*0.85)*(1-rock*0.6), patch=fbm(x,z,1500,4)+fbm(x,z,9000,4)*0.8;
    const beach=s.h<9&&s.water<=0?1-smooth(4,9,s.h):0, sand=[0.86,0.78,0.55];
    for(let k=0;k<3;k++){out[k]=mix(out[k],0.95,snow);out[k]=mix(out[k],sand[k],beach*(1-s.w[1]-s.w[3]));out[k]*=1+patch*0.34;
      out[k]=mix(out[k],[1.0,0.36,0.04][k],s.lava);}
    return out;}
  return {sample,color,weights,hash};
}
if(typeof module!=="undefined") module.exports={makeWorld,IDS};
