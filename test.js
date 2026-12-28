import {test} from 'node:test'
import assert from 'node:assert/strict'
import {run} from './api/agenda.js'
test('reserva concorrente, privacidade, recebimento e cancelamento',async()=>{
 process.env.ADMIN_PASSWORD='test'
 process.env.SHOP_PHONE='5585000000000'
 let data=[],version=0
 const db={async read(){return {rows:structuredClone(data),tag:version}},async write(path,rows,tag){if(tag!==version)throw Object.assign(Error('conflict'),{status:409});version++;data=rows}}
 const call=(action,props={},pwd='test',time='08')=>run({day:'2026-12-28',action,...props},pwd,db,'2026-12-28T'+time+':30:00')
 const book={hour:9,service:0,name:'Exemplo',phone:'85900000000'}
 const result=await Promise.allSettled([call('book',book),call('book',{...book,phone:'85900000002'})])
 assert.ok(result.every(r=>r.status==='fulfilled'))
 assert.equal(result.filter(r=>r.value.taken).length,1)
 assert.equal(data.length,1)
 assert.match(result[0].value.link,/wa.me\/5585000000000/)
 assert.equal((await call('free')).free.includes(9),false)
 assert.equal((await call('free')).rows,undefined)
 assert.deepEqual((await call('free',{day:'2027-01-03'})).free,[])
 await assert.rejects(call('list',{},'wrong'))
 assert.ok((await call('book',{...book,hour:8})).taken)
 const id=data[0].id
 await call('confirm',{id})
 await assert.rejects(call('pay',{id}))
 await call('pay',{id},'test','10')
 assert.equal(data[0].status,'Pago')
 assert.equal(data[0].price,25)
 await assert.rejects(call('cancel',{id}))
 await call('book',{...book,hour:11,phone:'85900000001'})
 await call('cancel',{id:data[1].id})
 assert.ok((await call('free')).free.includes(11))
})
import {notify} from './notify.js'
import {totals} from './api/movimento.js'
test('avisos e relatório não divulgam dados do cliente na planilha',async()=>{
 Object.assign(process.env,{WA_VERSION:'v20.0',WA_PHONE_ID:'123',WA_TEMPLATE:'agenda',WA_TOKEN:'fake'})
 const row={title:'Corte',name:'Exemplo',phone:'85900000000',hour:15,status:'Pago'}
 let body
 assert.ok(await notify(row,'2026-12-28',async (url,opts)=>{
  body=JSON.parse(opts.body)
  return Response.json({messages:[{id:'fake'}]})
 }))
 assert.deepEqual(body.template.components[0].parameters.map(x=>x.text),['Exemplo','Corte','28/12/2026','15h',row.phone])
 assert.deepEqual(totals('2026-12-28',[row]),['2026-12-28,Corte,1,0,0,1'])
})
import {privateAccess,record} from './sheets.js'
test('bloqueia exportação pública e separa pagamento de pedido',()=>{
 assert.equal(privateAccess({permissions:[{type:'anyone'},{type:'user'}]}),false)
 assert.equal(privateAccess({permissions:[{type:'domain'}]}),false)
 assert.equal(privateAccess({permissions:[{type:'user'}]}),true)
 assert.equal(record('2026-12-29',{status:'Cancelado',price:25})[8],0)
 assert.equal(record('2026-12-29',{status:'Pago',price:25})[8],25)
})
