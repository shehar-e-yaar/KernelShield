import {useEffect,useState} from 'react'
import type {Data,Row} from './model'

export const routes=['Overview','Containers','Alerts','Recovery','System']
export const route=()=>Math.max(0,routes.indexOf(location.hash.slice(1)))
export const cases=['benign','backup','suspicious','canary','slow']
export const clock=(ts?:number)=>ts?new Date(ts).toLocaleTimeString([], {hour12:false}):'—'
export const number=(n?:number)=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:1})
export const rowKey=(r:Row)=>[r.source,r.timestamp??r.second,r.score].join('-')
export const groups=(d:Data):Row[][]=>d.mode==='REPLAY'?(d.rows??[]).map(r=>[r]):d.rows?.length?[d.rows]:[]
export function append(history:Row[][],d:Data){
 if(d.mode!=='LIVE')return groups(d)
 const next=groups(d),last=history.at(-1)?.[0]
 if(!next.length||last?.timestamp===next[0][0].timestamp)return history
 return [...history,...next].slice(-60)
}
export function useFeed(scenario:string,page:number){
 const [data,set]=useState<Data>({mode:'Loading'})
 const [history,record]=useState<Row[][]>([])
 const [stream,status]=useState('Connecting')
 useEffect(()=>{
  let stopped=false,pending=false,retryReplay=false,ws:WebSocket|undefined,retry=0,last=0
  const control=new AbortController()
  async function read(path:string){
   const res=await fetch('/api/v1/'+path,{cache:'no-store',signal:AbortSignal.any([control.signal,AbortSignal.timeout(3300)])})
   if(!res.ok)throw Error()
   const d=await res.json()
   if(d.schema!==1||!(scenario?d.mode==='REPLAY'&&d.scenario===scenario:['LIVE','DEGRADED'].includes(d.mode)))throw Error()
   return d as Data
  }
  async function refresh(){
   if(stopped||pending)return
   pending=true
   try{
    const d=await read(scenario?'replay?scenario='+encodeURIComponent(scenario):page===3?'snapshots':page===4?'health':'overview')
    if(stopped)return
    retryReplay=false;set(d);record(h=>append(h,d))
   }catch{
    if(!stopped){retryReplay=true;set({mode:'DEGRADED',reason:'Service offline. Retrying…'});record([])}
   }finally{pending=false}
  }
  function connect(){
   if(stopped)return
   ws=new WebSocket('ws://'+location.host+'/api/v1/stream')
   ws.onmessage=e=>{
    if(stopped)return
    try{
     const m=JSON.parse(e.data)
     if(m.schema!==1||!Number.isInteger(m.sequence))return
     last=Date.now();status('Connected');void refresh()
    }catch{status('Invalid stream')}
   }
   ws.onclose=()=>{if(!stopped){status('Reconnecting');retry=window.setTimeout(connect,2000)}}
  }
  void refresh()
  if(!scenario)connect()
  const id=setInterval(()=>{
   if(scenario){if(retryReplay)void refresh();return}
   if(Date.now()-last>3500){status('Polling');void refresh()}
  },2000)
  return()=>{stopped=true;control.abort();clearInterval(id);clearTimeout(retry);ws?.close()}
 },[scenario,page])
 return {data,history,stream}
}


// The collector retains the latest demo even when a browser misses the event.
export function gaugeReading(data:Data,history:Row[][]){
 const replay=data.mode==='REPLAY'
 const recent=(replay?data.rows??[]:data.mode==='LIVE'?history.flat():[])
   .filter(r=>r.ready && (replay || !r.demo))
 const best=recent.reduce<Row|undefined>((a,r)=>!a||r.score>a.score?r:a,undefined)
 const demo=data.mode==='LIVE'?data.demo?.peak:undefined
 if(demo && (!best||demo.score>best.score||demo.score===best.score&&!best.alert))
   return {score:demo.score,label:'Demo peak',danger:false}
 return {score:best?.score,label:replay?'Replay peak':'Peak risk',danger:!replay&&!!best?.alert}
}
