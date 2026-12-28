import {google,base} from './sheets.js'
const defaults=[['Corte',25],['Barba',15],['Corte + barba',35]]
let cached,expires=0
export async function catalog(){
 const id=process.env.SHEET_ID
 if(!id)return {services:defaults,source:'local'}
 if(cached&&Date.now()<expires)return cached
 try{
  const url='https://docs.google.com/spreadsheets/d/'+id+'/gviz/tq?tqx=out:csv&gid=0&headers=0&range=B2:B4'
  let values
  if(process.env.GOOGLE_SERVICE_ACCOUNT_JSON){
   const result=await google(base()+'/values/'+encodeURIComponent('Serviços!B2:B4')+'?valueRenderOption=UNFORMATTED_VALUE')
   values=result.values.map(row=>Number(row[0]))
  }else{
   const res=await fetch(url,{signal:AbortSignal.timeout(3200)})
   if(!res.ok)throw Error()
   values=(await res.text()).trim().split(/\r?\n/).map(x=>Number(x.replaceAll('"','')))
  }
  if(values.length!==3||values.some(n=>!Number.isInteger(n)||n<1||n>9999))throw Error()
  cached={services:defaults.map(([name],i)=>[name,values[i]]),source:'planilha'}
  expires=Date.now()+60000
  return cached
 }catch{return cached||{services:defaults,source:'local'}}
}
