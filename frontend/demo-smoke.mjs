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
 const run=page.getByRole('button',{name:'Run live demo'})
 await run.click({timeout:18000})
 await page.getByText('Cancel',{exact:true}).click()
 const before=await read()
 assert.equal(before.mode,'LIVE')
 await run.click()
 await page.getByRole('button',{name:'Start test'}).click()
 await page.waitForTimeout(6000)
 const after=await read()
 console.log(after.demo)
 assert.equal(after.demo.state,'detected')
 assert.notEqual(before.demo.started,after.demo.started)
 assert(after.incidents.some(r=>r.demo===after.demo.started&&r.source==='alpha'&&r.score===70))
 for(const c of after.containers){
   assert(!c.paused&&c.bytes>before.containers.find(a=>a.id===c.id).bytes)
 }
 await page.getByText(/Peak score 70/).waitFor()
 await page.screenshot({path:'../docs/live-demo.png',fullPage:true})
 await page.setViewportSize({width:390,height:844})
 await page.reload()
 await page.getByText(/Peak score 70/).waitFor()
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
