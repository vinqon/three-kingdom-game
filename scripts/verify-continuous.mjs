// Full, unedited travel through the demo. Run at 5x so this test takes
// around 90 seconds. Do not jump any scenes or truncate the final ranks.
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const origin=process.argv[2]||'http://127.0.0.1:4173/';
const output=new URL('../artifacts/arrival-review/continuous/',import.meta.url);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 const faults=[];
 p.on('pageerror',e=>faults.push(e.message));p.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(-320))});
 const click=id=>p.getByTestId(id).click({timeout:7000});
 await p.goto(origin);await click('demo');
 await click('display-3d');await p.waitForTimeout(1100);await click('confirm-action');
 await click('view-pause');await click('view-follow');await click('view-speed');await click('view-speed');
 await p.evaluate(()=>{
   const c=document.querySelector('canvas');window.stream=[];
   function step(now){
     if(!c.dataset.stage)return;
     stream.push([now,+c.dataset.playhead,+c.dataset.distanceAlong,c.dataset.stage,+c.dataset.arrived,c.dataset.continuous,+c.dataset.camera.split(',')[5]]);
     requestAnimationFrame(step);
   }
   requestAnimationFrame(step);
 });
 await click('view-pause');
 const sample=async(key)=>p.screenshot({path:new URL(key+'.jpg',output).pathname,quality:95});
 for(const [key,phase] of [['march','行军'],['bridge','过桥'],['battle','交战'],['arrival','接管城池'],['flag','易帜']]){
   await p.waitForFunction(phase=>document.querySelector('canvas').dataset.stage===phase,phase,{timeout:90000});
   await sample(key);
   console.log(key);
 }
 await p.getByTestId('replay').waitFor({timeout:24000});
 assert.match(await p.locator('.war-log').innerText(),/攻占襄阳，留下2兵/);
 assert.equal(await p.locator('.troop-panel b').innerText(),'2');
 const frames=await p.evaluate(()=>stream);
 assert.ok(frames.length>400);
 let jump=0,delta=0,limit=Infinity,passed=0;
 for(let i=1;i<frames.length;i++){
   const prev=frames[i-1],f=frames[i];
   assert.equal(f[5],'true');assert.ok(f[1]>=prev[1]-1e-6);
   jump=Math.max(jump,f[1]-prev[1]);limit=Math.min(limit,f[6]);
   if(f[3]==='行军'&&prev[3]==='行军')delta=Math.max(delta,Math.abs(f[2]-prev[2]));
   if(f[3]==='接管城池'||f[3]==='易帜'){
     assert.ok(f[4]>=passed);passed=f[4];
   }
 }
 assert.ok(jump<.501&&delta<.137&&limit>=8);
 assert.equal(passed,200);assert.deepEqual(faults,[]);
 const result={frames:frames.length,seconds:(frames.at(-1)[0]-frames[0][0])/1000,simulationSeconds:frames.at(-1)[1],maxClockStep:jump,maxMarchStep:delta,closestDistance:limit,passed,faults};
 await writeFile(new URL('flow.json',output),JSON.stringify(result,null,2));console.log(result);
}finally{await browser.close()}
