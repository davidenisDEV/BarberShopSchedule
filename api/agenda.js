import {waitUntil} from '@vercel/functions'
import {sync} from '../sheets.js'
import {catalog} from '../catalog.js'
import {notify} from '../notify.js'
import {get,put} from '@vercel/blob'
import {randomUUID,timingSafeEqual} from 'node:crypto'


const hours=[8,9,10,11,13,14,15,16,17,18]
const local=()=>new Date(Date.now()-3*3600000).toISOString()
const error=(status,message)=>{throw Object.assign(new Error(message),{status})}
const store={
 async read(path){
  const obj=await get(path,{access:'private',useCache:false})
  return obj?{rows:await new Response(obj.stream).json(),tag:obj.blob.etag}:{rows:[]}
 },
 async write(path,rows,tag){
  try{await put(path,JSON.stringify(rows),{access:'private',addRandomSuffix:false,...(tag?{ifMatch:tag}:{allowOverwrite:false})})}
  catch(e){
   if(/precondition|already exists|alreadyexists|overwrite|etag mismatch/i.test(e.name+' '+e.message))error(409,'Agenda alterada. Atualize os horários.')
   throw e
  }
 }
}
export async function run(body,password,db=store,now=local()){
 for(let attempt=0;attempt<4;attempt++){
  try{return await transaction(body,password,db,now)}
  catch(e){
   if(!e.retry)throw e
   if(attempt===3)error(409,'A agenda mudou. Escolha uma das vagas atualizadas.')
   await new Promise(resolve=>setTimeout(resolve,40+Math.random()*100))
  }
 }
}
async function transaction(body,password,db,now){
 const {day,action,hour,id,service}=body
 const admin=['sync','list','confirm','cancel','pay'].includes(action)
 if(admin){
  const secret=Buffer.from(process.env.ADMIN_PASSWORD||'')
  const input=Buffer.from(password||'')
  if(!secret.length||secret.length!==input.length||!timingSafeEqual(secret,input))error(401,'Senha incorreta.')
 }
 if(action==='sync')return {message:await sync()}
 const today=now.slice(0,10)
 const date=new Date(day+'T12:00:00Z')
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||isNaN(date)||date.toISOString().slice(0,10)!==day)error(400,'Data inválida.')
 if(!admin&&(day<today||date-new Date(today+'T12:00:00Z')>30*86400000))error(400,'Escolha uma data nos próximos 30 dias.')
 const path='days/'+day+'.json'
 const [{rows:all,tag},{services,source}]=await Promise.all([db.read(path),admin?{}:catalog()])
 const rows=all.filter(r=>r.status!=='Cancelado')
 const cancelled=all.filter(r=>r.status==='Cancelado')
 const save=async values=>{
  try{await db.write(path,[...values,...cancelled],tag)}
  catch(e){if(e.status===409)e.retry=true;throw e}
  if(db===store&&process.env.GOOGLE_SERVICE_ACCOUNT_JSON)waitUntil(sync().then(message=>console.info(message)))
 }
 const free=hours.filter(h=>date.getUTCDay()!==0&&(day>today||h>Number(now.slice(11,13)))&&!rows.some(r=>r.hour===h))
 if(action==='free')return {services,source,free}
 if(action==='book'){
  const name=typeof body.name==='string'?body.name.trim().replace(/\s+/g,' '):''
  const phone=String(body.phone||'').replace(/\D/g,'')
  if(!Number.isInteger(service)||!services[service]||name.length<2||name.length>50||!/^\d{10,11}$/.test(phone))error(400,'Confira nome, serviço e WhatsApp com DDD.')
  const key=/^[a-f0-9-]{36}$/.test(body.key)?body.key:null
  const same=key&&rows.find(r=>r.key===key&&r.phone===phone&&r.hour===hour&&r.title===services[service][0]&&r.name===name)
  if(!same&&!free.includes(hour))return {taken:true,free}
  if(same)return {saved:true,link:'https://wa.me/'+process.env.SHOP_PHONE+'?text='+encodeURIComponent('Olá, João! Sou '+name+'. Pode confirmar '+same.title+' em '+day.split('-').reverse().join('/')+' às '+hour+'h?')}
  if(rows.some(r=>r.phone===phone))error(409,'Este telefone já tem um horário no dia. Fale com João para alterar.')
  const [title,price]=services[service]
  if(body.price!==undefined&&body.price!==price)error(409,'O preço mudou. Recarregue a página para conferir antes de reservar.')
  const row={id:randomUUID(),updated:new Date().toISOString(),key,name,phone,title,price,hour,status:'Pendente'}
  const shop=process.env.SHOP_PHONE
  if(!/^55\d{10,11}$/.test(shop))error(503,'WhatsApp indisponível.')
  await save([...rows,row])
  const notified=await notify(row,day)
  const msg='Olá, João! Sou '+name+'. Pode confirmar '+title+' em '+day.split('-').reverse().join('/')+' às '+hour+'h por R$ '+price+'?'
  return {notified,link:'https://wa.me/'+shop+'?text='+encodeURIComponent(msg)}
 }
 if(!admin)error(400,'Ação inválida.')
 if(action!=='list'){
  const row=rows.find(r=>r.id===id)
  if(!row||row.status==='Pago')error(409,'Atualize sua agenda.')
  row.updated=new Date().toISOString()
  if(action==='cancel')row.status='Cancelado'
  if(action==='confirm')row.status='Confirmado'
  if(action==='pay'){
   if(day>today||day===today&&row.hour>Number(now.slice(11,13)))error(400,'O atendimento ainda não começou.')
   row.status='Pago'
  }
  await save(rows)
 }
 return {rows:rows.filter(r=>r.status!=='Cancelado').sort((a,b)=>a.hour-b.hour)}
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 if(req.method==='GET'){try{return res.json(await run({action:'free',day:req.query.day||local().slice(0,10)}))}catch(e){return res.status(e.status||503).json({error:e.status?e.message:'Agenda indisponível'})}}
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(405).end()
 try{res.json(await run(req.body||{},req.headers['x-password']))}
 catch(e){if(!e.status)console.error(e.name);res.status(e.status||503).json({error:e.status?e.message:'Não foi possível acessar a agenda. Tente novamente.'})}
}
