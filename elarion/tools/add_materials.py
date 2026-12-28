def sub(f,a,b,n=1):
    s=open(f).read(); assert a in s,(f,a); open(f,"w").write(s.replace(a,b,n))
f="web/mesher.js"
# vertex = pos3 normal3 color4 mat6 (grass,snow,sand,ash,forest,stone); all zero = prop, no ground material
sub(f,"const push=(x,y,z,n,c,e)=>(V.push(x,y,z,n[0],n[1],n[2],c[0],c[1],c[2],e),V.length/10-1);",
"const NONE=[0,0,0,0,0,0];const push=(x,y,z,n,c,e,m=NONE)=>(V.push(x,y,z,n[0],n[1],n[2],c[0],c[1],c[2],e,...m),V.length/16-1);")
sub(f,"info.push({n,c,l:s.lava});","const m=materials(s);info.push({n,c,l:s.lava,m});")
sub(f,"push(i*step,s.h,j*step,n,c,s.lava);","push(i*step,s.h,j*step,n,c,s.lava,m);")
sub(f,"j*step,q.n,q.c,q.l);","j*step,q.n,q.c,q.l,q.m);")
sub(f,"const N=32;","""const N=32;
function materials(s){const m=s.w.slice(),t=v=>Math.max(0,Math.min(1,v));
  const snow=t((s.h-2600)/800)*(1-s.w[3])*(1-s.w[5]*0.85),beach=s.h<9&&s.water<=0?t((9-s.h)/5):0;
  for(let i=0;i<6;i++)m[i]*=(1-snow)*(1-beach);m[1]+=snow;m[2]+=beach*(1-snow);return m;}""")

f="web/app.js"
sub(f,"layout(location=2)in vec4 c;\nout vec3 P,Nn;out vec4 C;",
"layout(location=2)in vec4 c;layout(location=3)in vec3 ma;layout(location=4)in vec3 mb;\nout vec3 P,Nn,A,B;out vec4 C;")
sub(f,"Nn=n;C=c;","Nn=n;C=c;A=ma;B=mb;")
s=open(f).read()
a=s.index("`in vec3 P,Nn;in vec4 C;"); b=s.index("const water=prog(")
s=s[:a]+r"""`in vec3 P,Nn,A,B;in vec4 C;in float W;out vec4 o;uniform vec3 camMod;${FOG}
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
  grass=mix(grass,grass*vec3(1.35,1.22,0.55),smoothstep(0.08,0.35,big));
  grass=mix(grass,vec3(1.0,0.92,0.55),step(0.93,h2(floor(g*4.0)))*(1.0-smoothstep(0.05,0.25,px))*step(0.1,mid));
  // snow: soft drifts, blue hollows, sparkle
  vec3 snow=mix(col*vec3(0.86,0.92,1.06),col*1.06,smoothstep(-0.3,0.3,big+mid*0.4))*(1.0+grain*0.08);
  spark=A.y*step(0.985,h2(floor(g*8.0)))*(1.0-smoothstep(0.02,0.12,px));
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
  forest=mix(forest,vec3(0.62,0.34,0.62),step(0.95,h2(floor(g*3.0)))*(1.0-smoothstep(0.08,0.3,px))*0.8);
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
 // relief from the screen-space slope of the bump height
 vec3 dx=dFdx(P),dy=dFdy(P);float hx=dFdx(bump),hy=dFdy(bump);
 vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);
 if(abs(det)>1e-7&&length(P)<400.0)n=normalize(abs(det)*n-sign(det)*(hx*r1+hy*r2)*0.8);
 float d=max(dot(n,sun),0.0),toon=mix(d,smoothstep(0.15,0.55,d),0.55);
 vec3 amb=mix(vec3(0.30,0.27,0.33),vec3(0.48,0.58,0.76),n.y*0.5+0.5);
 vec3 lit=col*(amb+vec3(1.0,0.93,0.78)*toon*0.85)+spark*0.6;lit=mix(lit,C.rgb*1.3,C.a);
 o=vec4(fog(lit,P),1);gl_FragDepth=logz(W);}`);
"""+s[b:]
open(f,"w").write(s)
sub(f,"gl.uniform3f(p.u.camMod,cam.x%1024,0,cam.z%1024);","gl.uniform3f(p.u.camMod,((cam.x%4096)+4096)%4096,cam.y,((cam.z%4096)+4096)%4096);")
A="[[0,3,0],[1,3,3],[2,4,6]]"
B="[[0,3,0],[1,3,3],[2,4,6],[3,3,10],[4,3,13]]"
sub(f,"mesh(d.v,d.i,10,"+A+")","mesh(d.v,d.i,16,"+B+")")
sub(f,"const b=V.length/10;","const b=V.length/16;")
sub(f,"...c,0);}return b;};","...c,0,...(ny>0.8?[1,0,0,0,0,0]:[0,0,0,0,0,1]));}return b;};")
sub(f,"mesh(new Float32Array(V),new Uint32Array(I),10,"+A+")","mesh(new Float32Array(V),new Uint32Array(I),16,"+B+")")
