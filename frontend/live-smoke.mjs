import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const url='http://127.0.0.1:8080/'
 const read=async()=>await (await page.request.get(url+'api/v1/overview')).json()
 await page.goto(url)
 await page.getByText('LIVE',{exact:true}).waitFor({timeout:8000})
 await page.locator('.p0').waitFor()
 const a=await read()
 assert.equal(a.mode,'LIVE')
 assert.equal(a.containers.length,3)
 await page.waitForTimeout(3000)
 const b=await read()
 for(const c of a.containers){
   const d=b.containers.find(x=>x.id===c.id)
   assert(d.bytes>c.bytes&&d.identity==='Verified'&&!d.paused)
   assert(b.processes.some(x=>x.container===c.name))
 }
 await page.screenshot({path:'../docs/live-overview.png'})
 await page.getByRole('link',{name:'System',exact:true}).first().click()
 await page.getByText('Connected',{exact:true}).waitFor(); assert.equal(b.attached,16); await page.getByText(/paired runs/).waitFor({timeout:8000})
 await page.waitForTimeout(500)
 await page.screenshot({path:'../docs/live-benchmark.png',fullPage:true})
 assert.deepEqual(errors,[])
 console.log('16 tracepoints, 3 advancing worker counters, process samples, WebSocket and performance report verified')
}finally{await browser.close()}


