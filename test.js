import {test} from 'node:test'
import assert from 'node:assert/strict'
import {run} from './api/agenda.js'
test('reserva concorrente, privacidade, recebimento e cancelamento',async()=>{
 process.env.ADMIN_PASSWORD='test'
 process.env.SHOP_PHONE='5585000000000'
 let data=[],version=0
 const db={async read(){return {rows:structuredClone(data),tag:version}},async write(path,rows,tag){if(tag!==version)throw Error('conflict');version++;data=rows}}
 const call=(action,props={},pwd='test',time='08')=>run({day:'2026-12-28',action,...props},pwd,db,'2026-12-28T'+time+':30:00')
 const book={hour:9,service:0,name:'Exemplo',phone:'85900000000'}
 const result=await Promise.allSettled([call('book',book),call('book',book)])
 assert.equal(result.filter(r=>r.status==='fulfilled').length,1)
 assert.match(result[0].value.link,/wa.me\/5585000000000/)
 assert.equal((await call('free')).free.includes(9),false)
 assert.equal((await call('free')).rows,undefined)
 assert.deepEqual((await call('free',{day:'2027-01-03'})).free,[])
 await assert.rejects(call('list',{},'wrong'))
 await assert.rejects(call('book',{...book,hour:8}))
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
