import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:980}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(8000)
 const url='http://127.0.0.1:8080/'
 await page.goto(url)
 await page.getByText('LIVE',{exact:true}).waitFor()
 await page.waitForTimeout(2200)
 await page.screenshot({path:'../docs/district.png',fullPage:true})
 await page.locator('.p0').click()
 await page.getByRole('dialog').waitFor()
 await page.screenshot({path:'../docs/district-popup.png'})
 await page.getByText('View evidence').click()
 await page.getByRole('heading',{name:'Alerts',exact:true}).waitFor()
 assert.equal(await page.getByLabel('Container',{exact:true}).inputValue(),'alpha')
 await page.getByLabel('Toggle menu').click()
 assert.equal(await page.locator('nav a').count(),5)
 const visit=async n=>{await page.locator('nav').getByRole('link',{name:n,exact:true}).click();await page.getByRole('heading',{name:n,exact:true}).waitFor()}
 await visit('Overview')
 await page.getByText('Run replay').click()
 await page.getByText('REPLAY',{exact:true}).waitFor()
 for(const n of ['Containers','Alerts','Recovery','System']){
  await visit(n)
  if(n==='Alerts'){
   assert.equal(await page.locator('.incident').count(),2)
   await page.getByText('Mark reviewed').first().click()
   await page.getByLabel('Review status').selectOption('Open')
   assert.equal(await page.locator('.incident').count(),1)
   assert((await page.getByText('Export report').getAttribute('href')).startsWith('data:'))
  }
  assert.equal(await page.getByText('Run live demo').count(),0)
 }
 await page.getByText('Exit replay',{exact:true}).click()
 await page.getByText('LIVE',{exact:true}).waitFor()
 await page.getByLabel('Search',{exact:true}).fill('beta')
 await page.keyboard.press('Enter')
 await page.getByRole('heading',{name:'beta'}).waitFor()
 await page.reload()
 await page.getByRole('heading',{name:'Containers'}).waitFor()
 for(const width of [1024,390]){
  await page.setViewportSize({width,height:900})
  for(const n of ['Overview','Containers','Alerts','Recovery','System']){
    await visit(n);await page.waitForTimeout(300)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+' overflows at '+width)
    if(n==='Overview')await page.screenshot({path:'../docs/district-'+width+'.png',fullPage:true})
  }
 }
 await page.context().setOffline(true)
 await page.getByText('DEGRADED',{exact:true}).waitFor({timeout:12000})
 await page.context().setOffline(false)
 await page.getByText('LIVE',{exact:true}).waitFor()
 assert.deepEqual(errors,[])
 console.log('Five routes, map popup, evidence, export, replay, search, reload, layouts and offline recovery passed')
}finally{await browser.close()}

