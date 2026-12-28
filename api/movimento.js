import {get,list} from '@vercel/blob'
export function totals(day,rows){
 const result=[]
 for(const title of ['Corte','Barba','Corte + barba']){
  const group=rows.filter(r=>r.title===title&&r.status!=='Cancelado')
  if(!group.length)continue
  const count=status=>group.filter(r=>r.status===status).length
  result.push([day,title,group.length,count('Pendente'),count('Confirmado'),count('Pago')].join(','))
 }
 return result
}
export default async function handler(req,res){
 if(!process.env.REPORT_KEY||req.query.key!==process.env.REPORT_KEY)return res.status(404).end()
 try{
  const paths=[]
  let cursor
  do{
   const page=await list({prefix:'days/',cursor})
   paths.push(...page.blobs.map(b=>b.pathname).filter(p=>/^days\/\d{4}-\d\d-\d\d\.json$/.test(p)))
   cursor=page.hasMore?page.cursor:null
  }while(cursor)
  const lines=['Data,Serviço,Reservas,Pendentes,Confirmados,Pagos']
  for(let i=0;i<paths.length;i+=12){
   const groups=await Promise.all(paths.slice(i,i+12).map(async p=>{
    const blob=await get(p,{access:'private',useCache:false})
    return totals(p.slice(5,15),await new Response(blob.stream).json())
   }))
   lines.push(...groups.flat())
  }
  res.setHeader('Content-Type','text/csv; charset=utf-8')
  res.setHeader('Cache-Control','public, s-maxage=300')
  res.end(lines.join('\n'))
 }catch{res.status(503).end()}
}
