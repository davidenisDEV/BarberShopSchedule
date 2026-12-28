const $=id=>document.getElementById(id)
const demo=new URLSearchParams(location.search).has('demo')
let requestKey=crypto.randomUUID()
const today=()=>new Date(Date.now()-10800000).toISOString().slice(0,10)
const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const br=d=>d.split('-').reverse().join('/')
const money=n=>'R$ '+n
let pwd=sessionStorage.getItem('joao')||'',service=0,hour,services=[],free=[],revision=0
function add(parent,tag,text,cls){
 const el=document.createElement(tag)
 el.textContent=text
 if(cls)el.className=cls
 parent.append(el)
 return el
}
function btn(parent,text,fn,active){
 const b=add(parent,'button',text)
 b.type='button'
 b.onclick=fn
 if(active!==undefined)b.setAttribute('aria-pressed',active)
 return b
}
async function api(body){
 $('error').textContent=''
 if(!navigator.onLine)throw Error('Sem internet. Reconecte e tente novamente.')
 let res,data
 try{
 res=await fetch('/api/agenda',{method:'POST',signal:AbortSignal.timeout(16000),headers:{'Content-Type':'application/json','X-Password':pwd},body:JSON.stringify(body)})
 data=await res.json()
 }catch{throw Error('Conexão instável. Tente novamente com os mesmos dados.')}
 if(!res.ok)throw new Error(data.error)
 return data
}
function fail(e){$('error').textContent=e.message||'Verifique a conexão e tente de novo.';$('error').scrollIntoView({block:'nearest'})}
const date=$('date'),when=$('when')
function render(){
 $('services').replaceChildren()
 services.forEach(([title,price],i)=>add(btn($('services'),title,()=>{service=i;render()},service===i),'b',money(price)))
 $('hours').replaceChildren()
 free.forEach(h=>btn($('hours'),h+'h',()=>{hour=h;render()},hour===h))
 if(!free.length)add($('hours'),'p','Sem horários livres. Escolha outro dia.')
 $('send').disabled=!hour
 $('send').textContent=hour?'Reservar às '+hour+'h · '+money(services[service][1])+(demo?' · Simular':''):'Escolha um horário'
}
async function load(){
 const rev=++revision
 hour=null
 $('send').disabled=true
 $('hours').textContent='Consultando…'
 $('dates').replaceChildren()
 for(let i=0;i<6;i++){
  const d=shift(today(),i)
  const label=i===0?'Hoje':i===1?'Amanhã':new Date(d+'T12:00Z').toLocaleDateString('pt-BR',{weekday:'short',timeZone:'UTC'})
  add(btn($('dates'),label,()=>{date.value=d;load()},date.value===d),'b',br(d).slice(0,5))
 }
 free=[]
 try{
  const data=demo?{services:[['Corte',25],['Barba',15],['Corte + barba',35]],free:[9,10,14,15,17]}:await api({action:'free',day:date.value})
  if(rev!==revision)return
  services=data.services;free=data.free;render()
 }catch(e){if(rev===revision){$('hours').textContent='';btn($('hours'),'Recarregar',load);fail(e)}}
}
$('booking').onsubmit=async e=>{
 e.preventDefault()
 if(!hour||$('send').disabled)return
 const day=date.value
 const summary=services[service][0]+' · '+br(day)+' às '+hour+'h · '+money(services[service][1])
 if(demo){$('client').hidden=true;$('success').hidden=false;$('success').querySelector('small').textContent='DEMONSTRAÇÃO';$('success').querySelector('h2').textContent='Simulação concluída';$('summary').textContent=summary;$('notice').textContent='Nenhum horário foi reservado.';$('wa').remove();$('success').querySelector('a').href='/?demo';scrollTo(0,0);return}
 if($('name').value.trim().length<2)return fail(Error('Digite seu nome.'))
 const phone=$('phone').value.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'')
 if(!/^\d{10,11}$/.test(phone))return fail(Error('Informe seu WhatsApp com DDD.'))
 $('booking').inert=true
 $('send').disabled=true
 $('send').textContent='Reservando…'
 try{
  const {link,notified,taken,free:available}=await api({action:'book',price:services[service][1],key:requestKey,day,hour,service,name:$('name').value,phone})
  if(taken){
   $('booking').inert=false;free=available;hour=null;render()
   $('hours').prepend(Object.assign(document.createElement('p'),{textContent:'Essa vaga acabou de ser ocupada. Seus dados foram mantidos. Escolha outro horário.'}))
   $('hours').scrollIntoView({block:'center'});return
  }
  $('client').hidden=true;$('success').hidden=false
  $('summary').textContent=summary;$('wa').href=link
  scrollTo(0,0)
  if(notified){
   $('notice').textContent='Aviso encaminhado ao WhatsApp do João. Aguarde a confirmação dele.'
   $('wa').textContent='Falar com João'
  }else location.assign(link)
 }catch(e){$('booking').inert=false;render();fail(e)}
}
async function agenda(action='list',id){
 if(!when.value)return
 const day=when.value
 $('desk').inert=true
 $('login').inert=true
 $('list').replaceChildren();$('stats').replaceChildren()
 try{
  const {rows}=await api({action,day,id})
  sessionStorage.setItem('joao',pwd)
  $('login').hidden=true;$('desk').hidden=false
  const paid=rows.filter(r=>r.status==='Pago')
  for(const [title,value] of [['Clientes',new Set(rows.map(r=>r.phone)).size],['Atendidos',paid.length],['Recebido',money(paid.reduce((s,r)=>s+r.price,0))]])add(add($('stats'),'div',title,'stat'),'b',value)
  if(!rows.length)add($('list'),'p','Nenhum horário marcado neste dia.')
  for(const r of rows){
   const card=add($('list'),'article','')
   add(card,'small',r.status.toUpperCase())
   add(card,'b',r.hour+'h · '+r.name)
   add(card,'div',r.title+' · '+money(r.price))
   const msg='Olá, '+r.name+'! Aqui é o João. '+(r.status==='Confirmado'?'Confirmado':'Sobre seu horário')+' em '+br(day)+' às '+r.hour+'h.'
   add(card,'a','WhatsApp · '+r.phone).href='https://wa.me/55'+r.phone+'?text='+encodeURIComponent(msg)
   if(r.status==='Pago')continue
   const row=add(card,'div','','row')
   if(r.status==='Pendente')btn(row,'Confirmar',()=>agenda('confirm',r.id))
   if(day<today()||day===today()&&r.hour<=new Date(Date.now()-10800000).getUTCHours())btn(row,'Recebi',()=>confirm('Registrar recebimento de '+money(r.price)+' de '+r.name+'?')&&agenda('pay',r.id))
   btn(row,'Cancelar',()=>confirm('Cancelar e liberar o horário de '+r.name+'?')&&agenda('cancel',r.id))
  }
 }catch(e){fail(e)}finally{$('desk').inert=false;$('login').inert=false}
}
if(demo){
 $('toggle').remove()
 $('client').querySelector('h2').textContent='Demonstração'
 $('client').querySelector('p').textContent='Experimente escolher um horário fictício. Nenhuma reserva será feita.'
 for(const id of ['name','phone']){$(id).required=false;$(id).parentElement.hidden=true}
 $('booking').querySelector('p').remove()
 $('booking').querySelectorAll('h3')[2].remove()
}
if(!demo&&location.search.includes('admin')){
 $('admin').hidden=false;$('toggle').href='/';$('toggle').textContent='Agendar'
 when.value=today()
 $('login').onsubmit=e=>{e.preventDefault();pwd=$('pass').value.trim();agenda()}
 $('sync').onclick=async()=>{
  $('sync').disabled=true
  $('report').textContent='Sincronizando…'
  try{$('report').textContent=(await api({action:'sync'})).message}
  catch(e){$('report').textContent=e.message}
  finally{$('sync').disabled=false}
 }
 $('exit').onclick=()=>{sessionStorage.removeItem('joao');location.reload()}
 $('prev').onclick=()=>{when.value=shift(when.value||today(),-1);agenda()}
 $('next').onclick=()=>{when.value=shift(when.value||today(),1);agenda()}
 $('today').onclick=()=>{when.value=today();agenda()}
 when.onchange=$('refresh').onclick=()=>agenda()
 if(pwd)agenda()
}else{
 pwd=''
 $('client').hidden=false;date.min=today();date.max=shift(today(),30)
 date.value=today();date.onchange=load;load()
}
