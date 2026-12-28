import {sign} from 'node:crypto'
import {get,list} from '@vercel/blob'

const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
let cache
async function token(){
 const now=Math.floor(Date.now()/1000)
 if(cache?.expiry>now)return cache.token
 const {client_email,private_key}=JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON)
 const aud='https://oauth2.googleapis.com/token'
 const scope='https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.metadata.readonly'
 const payload=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:client_email,aud,scope,iat:now,exp:now+3600})
 const assertion=payload+'.'+sign('RSA-SHA256',Buffer.from(payload),private_key).toString('base64url')
 const response=await fetch(aud,{method:'POST',signal:AbortSignal.timeout(4500),body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})})
 const data=await response.json()
 if(!response.ok||!data.access_token)throw Error('Conta Google indisponível')
 cache={token:data.access_token,expiry:now+3000}
 return cache.token
}
export async function google(url,body){
 const response=await fetch(url,{method:body?'POST':'GET',signal:AbortSignal.timeout(5500),headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
 if(!response.ok)throw Error('Google indisponível')
 return response.json()
}
export const base=()=> 'https://sheets.googleapis.com/v4/spreadsheets/'+process.env.SHEET_ID
export function privateAccess(acl){
 return !acl.nextPageToken&&acl.permissions?.length>0&&acl.permissions.every(p=>p.type==='user')
}
export function record(day,row){
 return [row.id,day,String(row.hour).padStart(2,'0')+':00',row.name,row.phone,row.title,row.price,row.status,row.status==='Pago'?row.price:0,row.updated||'']
}
export async function sync(){
 if(!process.env.GOOGLE_SERVICE_ACCOUNT_JSON)return 'Configure a conta do Google na Vercel.'
 try{
  const lines=[]
  let cursor
  do{
   const page=await list({prefix:'days/',cursor})
   const paths=page.blobs.map(b=>b.pathname).filter(p=>/^days\/\d{4}-\d\d-\d\d\.json$/.test(p))
   for(let i=0;i<paths.length;i+=10){
    const parts=await Promise.all(paths.slice(i,i+10).map(async p=>{
     const blob=await get(p,{access:'private',useCache:false})
     const rows=await new Response(blob.stream).json()
     return rows.map(r=>record(p.slice(5,15),r))
    }))
    lines.push(...parts.flat())
   }
   cursor=page.hasMore?page.cursor:null
  }while(cursor)
  lines.sort((a,b)=>a[1].localeCompare(b[1])||a[2].localeCompare(b[2]))
  const acl=await google('https://www.googleapis.com/drive/v3/files/'+process.env.SHEET_ID+'/permissions?fields=nextPageToken,permissions(type)')
  if(!privateAccess(acl))return 'Restrinja o acesso da planilha a usuários individuais.'
  const rows=lines.map(line=>({values:line.map(x=>({userEnteredValue:typeof x==='number'?{numberValue:x}:{stringValue:x}}))}))
  const requests=[]
  if(rows.length>=2000){
   const meta=await google(base()+'?fields=sheets(properties(sheetId,gridProperties(rowCount)))')
   const size=meta.sheets.find(s=>s.properties.sheetId===102).properties.gridProperties.rowCount
   if(size<=rows.length)requests.push({appendDimension:{sheetId:102,dimension:'ROWS',length:rows.length+500-size}})
  }
  requests.push({updateCells:{range:{sheetId:102,startRowIndex:1,startColumnIndex:0,endColumnIndex:10},rows,fields:'userEnteredValue'}})
  await google(base()+':batchUpdate',{requests})
  return 'Base atualizada com '+lines.length+' pedidos.'
 }catch{return 'Falha ao sincronizar. Confira a conta e as permissões da planilha.'}
}
