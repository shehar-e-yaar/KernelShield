import {useEffect,useState,useRef} from 'react'
import type {Data} from './model'

export function LiveDemo({data}:{data:Data}){
 const demo=data.demo
 const [pending,setPending]=useState(false)
 const [error,setError]=useState('')
 const [previous,setPrevious]=useState<number>()
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   if(!pending)return
   if(demo?.started!==previous){setPending(false);return}
   const timer=setTimeout(()=>{setPending(false);setError('No response. Check System health.')},6500)
   return ()=>clearTimeout(timer)
 },[pending,previous,demo?.started])
 if(data.mode!=='LIVE'||!demo)return null
 const running=pending||demo.state==='running'
 const peak=demo.peak
 async function start(){
   dialog.current?.close()
   setPrevious(demo?.started);setPending(true);setError('')
   try{
     const res=await fetch('/api/v1/demo/alpha',{method:'POST',headers:{'X-Confirm-Lab':'alpha-v1'},signal:AbortSignal.timeout(4000)})
     if(!res.ok)throw Error()
   }catch{setPending(false);setError('Could not start. Check alpha and try again.')}
 }
 return <div className="demo">
   <div aria-live="polite"><strong>{running?'Watching alpha…':error|| (demo.state==='failed'?'Demo could not start':peak?(peak.alert?'Demo alert':'No alert')+' · Peak score '+peak.score+'/100':'Live demo')}</strong>
   <p>{running?'Checking writes and renames for three seconds.':peak?<>{new Date(peak.timestamp!).toLocaleTimeString()} · {Math.round(peak.writes).toLocaleString()} writes/s · {peak.mutations.toFixed(1)} file changes/s · Alert at {data.policy?.threshold}</>:'Test detection with one temporary file in alpha.'}</p></div>
   <button className="primary" disabled={running||!demo.available} onClick={()=>dialog.current?.showModal()}>{running?'Running…':demo.cooldown?'Retry in '+demo.cooldown+'s':demo.available?'Run live demo':'Waiting for alpha'}</button>
   <dialog ref={dialog} aria-labelledby="confirm-title"><h2 id="confirm-title">Run a live test in alpha?</h2>
     <p>Alpha will write to one new file, rename it and remove it. The other containers keep running.</p>
     <button onClick={()=>dialog.current?.close()}>Cancel</button><button className="primary" onClick={start}>Start test</button>
   </dialog>
 </div>
}
