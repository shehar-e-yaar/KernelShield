import {expect,it} from 'vitest'
import {sum} from './model'
import {routes,append} from './feed'
it('keeps unavailable counters distinct from zero',()=>{
 expect(sum([],'sent')).toBe('—')
 expect(sum([{name:'a',identity:'Synthetic'}],'lost')).toBe('—')
 expect(sum([{name:'a',identity:'Verified',lost:0}],'lost')).toBe(0)
})
it('has unique routes',()=>expect(new Set(routes).size).toBe(5))

it('keeps one sample per window and separates replay',()=>{
 const row={source:'alpha',writes:0,mutations:0,score:0,baseline:0,canary:false,alert:false,ready:true,timestamp:1}
 const d={mode:'LIVE',rows:[row]}
 const h=append([],d)
 expect(append(h,d)).toHaveLength(1)
 expect(append(h,{mode:'DEGRADED'})).toHaveLength(0)
 expect(append(h,{mode:'REPLAY',rows:[{...row,source:'fixture-a',second:1}]}).flat().map(x=>x.source)).toEqual(['fixture-a'])
})

import {gaugeReading} from './feed'
it('uses the collector peak after refresh or a missed sample without masking higher live risk',()=>{
 const row={source:'alpha',writes:10,mutations:0,score:0,baseline:10,canary:false,alert:false,ready:true}
 const d={mode:'LIVE',demo:{available:true,state:'detected',cooldown:0,peak:{...row,score:70,alert:true}}}
 expect(gaugeReading(d,[]).score).toBe(70)
 expect(gaugeReading(d,[[row]]).label).toBe('Demo peak')
 expect(gaugeReading(d,[[{...row,score:95,alert:true}]]).score).toBe(95)
 expect(gaugeReading({...d,mode:'REPLAY',rows:[row]},[]).score).toBe(0)
 expect(gaugeReading({...d,mode:'DEGRADED'},[]).score).toBeUndefined()
})
