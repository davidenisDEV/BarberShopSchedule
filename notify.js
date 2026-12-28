// Uma falha no provedor não desfaz uma reserva já gravada.
export async function notify(row,day,transport=fetch){
 const {WA_TOKEN,WA_PHONE_ID,WA_TEMPLATE,WA_VERSION,SHOP_PHONE}=process.env
 if(!WA_TOKEN||!WA_TEMPLATE||!/^\d+$/.test(WA_PHONE_ID)||!/^v\d+\.\d+$/.test(WA_VERSION))return false
 const fields=[row.name,row.title,day.split('-').reverse().join('/'),row.hour+'h',row.phone]
 try{
  const result=await transport('https://graph.facebook.com/'+WA_VERSION+'/'+WA_PHONE_ID+'/messages',{
   method:'POST',signal:AbortSignal.timeout(5500),
   headers:{Authorization:'Bearer '+WA_TOKEN,'Content-Type':'application/json'},
   body:JSON.stringify({messaging_product:'whatsapp',to:SHOP_PHONE,type:'template',template:{
    name:WA_TEMPLATE,language:{code:'pt_BR'},components:[{type:'body',parameters:fields.map(text=>({type:'text',text}))}]
   }})
  })
  if(result.ok&&(await result.json()).messages?.[0]?.id)return true
  console.warn('Aviso não aceito',result.status)
 }catch{console.warn('WhatsApp indisponível')}
 return false
}
