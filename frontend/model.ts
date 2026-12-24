export type Row={demo?:number,source:string,writes:number,mutations:number,score:number,baseline:number,canary:boolean,alert:boolean,ready:boolean,second?:number,timestamp?:number}
export type Container={pid?:number,name:string,identity:string,paused?:boolean,cg?:number,id?:string,attempts?:number[],completed?:number[],sent?:number,lost?:number,bytes?:number}
export type Data={demo?:{state:string,available:boolean,cooldown:number,started?:number,peak?:Row},experiment?:Record<string,unknown>,collector?:{cpuCorePercent:number,rssKiB:number},mode:string,reason?:string,timestamp?:number,containers?:Container[],processes?:Record<string,string|number>[],incidents?:Row[],rows?:Row[],policy?:Record<string,number>,database?:boolean,attached?:number,scenario?:string,health?:Record<string,unknown>,snapshots?:Record<string,unknown>[],benchmarks?:Record<string,unknown>}
export const sum=(c:Container[],k:'sent'|'lost')=>c.length&&c.every(x=>typeof x[k]==='number')?c.reduce((s,x)=>s+x[k]!,0):'—'


