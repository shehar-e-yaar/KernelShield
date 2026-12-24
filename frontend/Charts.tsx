import {number,clock} from './feed'
import type {Data,Row} from './model'
const colors=['#7DD3FC','#5EEAD4','#A5B4FC']
export function Spark({values}:{values:number[]}){
 if(values.length<2)return <p>Waiting for more samples…</p>
 const max=Math.max(1,...values)
 return <svg viewBox="0 0 240 42" role="img" aria-label="Recent writes per second">
  <polyline points={values.map((v,i)=>[240*i/(values.length-1),40-37*v/max].join(',')).join(' ')} fill="none" stroke="#7DD3FC" strokeWidth="2"/>
 </svg>
}
export function Gauge({risk,threshold}:{risk?:number,threshold:number}){
 const angle=Math.PI*(1-threshold/100)
 return <svg width="100" height="56" viewBox="0 0 100 56" aria-label={'Risk threshold '+threshold}>
  <path d="M8 50 A42 42 0 0 1 92 50" fill="none" stroke="#334155" strokeWidth="10" strokeLinecap="round"/>
  {!!risk&&<path d="M8 50 A42 42 0 0 1 92 50" pathLength="100" strokeDasharray={risk+' 100'} fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round"/>}
  <path stroke="#f1f5f9" strokeWidth="2" d={'M'+(50+35*Math.cos(angle))+' '+(50-35*Math.sin(angle))+'L'+(50+49*Math.cos(angle))+' '+(50-49*Math.sin(angle))}/>
 </svg>
}
export function Donut({data}:{data:Data}){
 const c=data.containers??[],vals=c.map(v=>v.completed?.reduce((a,b)=>a+b,0)??0)
 const total=vals.reduce((a,b)=>a+b,0)
 let end=0
 const stops=vals.map((n,i)=>colors[i]+' '+end+'% '+(end+=100*n/total)+'%')
 return <section><h2>Successful system calls</h2>{!total?<p>{data.mode==='REPLAY'?'No system calls in replay.':'Waiting for counters.'}</p>:
 <div className="donutrow"><div className="donut" style={{background:'conic-gradient('+stops.join(',')+')'}}><b>Total<br/>{Intl.NumberFormat('en',{notation:'compact'}).format(total)}</b></div>
 <div>{c.map((v,i)=><div key={v.name} className="legend"><i style={{background:colors[i]}}/>{v.name}<b title={number(vals[i])}>{number(vals[i]*100/total)}%</b></div>)}</div></div>}</section>
}
export function Bars({history}:{history:Row[][]}){
 const rates=history.map(rows=>rows.reduce((v,r)=>v+r.writes,0)),max=Math.max(...rates,1)
 const label=(i:number)=>{const r=history[i]?.[0];return r?.second?'+'+r.second+'s':clock(r?.timestamp)}
 return <section><div className="split"><h2>Writes per second</h2><small>{history[0]?.[0].second?'Replay':history.length+' / 60 samples'}</small></div>
 {!rates.length?<p>Waiting for writes.</p>:<><div className="bars">{rates.map((v,i)=><span key={i} style={{height:Math.max(1,v/max*100)+'%'}} title={label(i)+' · '+number(v)+' writes/s'} aria-label={number(v)+' writes per second'}/>)}</div>
 <div className="split"><small>{label(0)}</small><small>Max {number(Math.max(...rates))}</small><small>{label(rates.length-1)}</small></div></>}</section>
}
