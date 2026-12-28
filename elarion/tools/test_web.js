// Headless smoke test: loads the prototype, visits each view, records errors and stats, saves screenshots.
const {chromium}=require("playwright"),path=require("path");
(async()=>{const b=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
  const p=await b.newPage({viewport:{width:420,height:800}}),errs=[];
  p.on("pageerror",e=>errs.push(e.message));p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
  await p.goto("file://"+path.resolve(__dirname,"../web/elarion.html"));
  const shot=async name=>{const t=Date.now();await p.waitForTimeout(1500);
    await p.waitForFunction(()=>window.STATE&&STATE.inflight===0&&STATE.want===0,null,{timeout:90000}).catch(()=>{});
    await p.screenshot({path:`/tmp/shot_${name}.png`});console.log(name,JSON.stringify(await p.evaluate(()=>STATE)),(Date.now()-t)+"ms");};
  await shot("start");
  for(const r of ["Frostheim","Solhara","Ignivar","Sylvaris","Aetherion","World view","Cross a border"]){
    await p.getByRole("button",{name:r}).click();await shot(r.replace(/ /g,"_"));}
  await p.getByRole("button",{name:"Verdania"}).click();await p.evaluate(()=>API.setWalk(true));await shot("walk");
  console.log("errors:",errs);await b.close();})();
