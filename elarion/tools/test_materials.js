// Screenshots each region close to the ground (materials check).
const {chromium}=require("playwright"),path=require("path");
(async()=>{const b=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
  const p=await b.newPage({viewport:{width:420,height:640}}),errs=[];
  p.on("pageerror",e=>errs.push(e.message));p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
  await p.goto("file://"+path.resolve(__dirname,"../web/elarion.html"));await p.waitForTimeout(1500);if(errs.length){console.log(errs);process.exit(1);}
  for(const r of ["verdania","frostheim","solhara","ignivar","sylvaris","aetherion"]){
    await p.evaluate(r=>{const q=WORLD.viewpoints[r];API.setWalk(false);API.goto(q[0],q[1],9,0.4,-0.38);},r);
    await p.waitForTimeout(1500);
    await p.waitForFunction(()=>STATE.inflight===0&&STATE.want===0,null,{timeout:80000}).catch(()=>{});
    await p.screenshot({path:`/tmp/mat_${r}.png`});}
  console.log("errors:",errs);await b.close();})();
