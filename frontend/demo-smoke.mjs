import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}})
 const url='http://127.0.0.1:8080/'
 const read=async()=>await (await page.request.get(url+'api/v1/overview')).json()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url)
 await page.reload()
 const gauge=page.locator('.metric.gauge b')
 await gauge.waitFor()
 console.log('After refresh',await gauge.textContent())
 const run=page.getByRole('button',{name:'Run live demo'})
 await run.click({timeout:18000})
 await page.getByText('Cancel',{exact:true}).click()
 const before=await read()
 assert.equal(before.mode,'LIVE')
 await run.click()
  // Model a browser tab missing the brief write spike between two reads.
 const resume=Date.now()+4100
 await page.route('**/api/v1/overview',async route=>{
   await new Promise(resolve=>setTimeout(resolve,Math.max(0,resume-Date.now())))
   await route.continue().catch(()=>{})
 })
 await page.getByRole('button',{name:'Start test'}).click()
 await page.waitForTimeout(8000)
 const after=await read()
 console.log(after.demo)
 assert.equal(after.demo.state,'detected')
 assert.notEqual(before.demo.started,after.demo.started)
 assert(after.incidents.some(r=>r.demo===after.demo.started&&r.source==='alpha'&&r.score===70))
 for(const c of after.containers){
   assert(!c.paused&&c.bytes>before.containers.find(a=>a.id===c.id).bytes)
 }
 await page.locator('.demoMeta').filter({hasText:'Peak 70/100'}).waitFor({timeout:8000,state:'attached'})
 console.log('Gauge',await gauge.textContent())
 assert.equal(await gauge.textContent(),String(after.demo.peak.score))

 await page.setViewportSize({width:390,height:844})
 await page.reload()
 await page.locator('.demoMeta').filter({hasText:'Peak 70/100'}).waitFor({timeout:8000,state:'attached'})
 console.log('Gauge',await gauge.textContent())
 assert.equal(await gauge.textContent(),String(after.demo.peak.score))
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
