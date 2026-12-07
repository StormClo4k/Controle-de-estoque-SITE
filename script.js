'use strict';
/* ===== MeuEstoque — Sistema de gestão de loja (Vanilla JS + LocalStorage) ===== */

/* ---------- Dados e persistência ---------- */
const KEY='meuestoque_v2';
const DEF=()=>({cfg:{name:'Minha Loja',theme:'auto',lastBackup:'',goal:0,cardFee:0,accent:'#635bff',logoText:'M',logoData:'',compact:false},p:[],mv:[],s:[],ex:[],l:[],c:[],sp:[],pc:[],rec:[],audit:[],ar:[],ap:[],cash:[],returns:[],seq:0,demo:false});
// Valida a estrutura de um objeto de dados (usado ao carregar e ao importar backup)
const nf=v=>typeof v==='number'&&isFinite(v);
function valid(o){
  const required=['p','mv','s','ex','l'],optional=['c','sp','pc','rec','audit','ar','ap','cash','returns'];
  return !!o&&typeof o==='object'&&required.every(k=>Array.isArray(o[k]))&&optional.every(k=>o[k]===undefined||Array.isArray(o[k]))
    &&o.p.every(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&nf(p.cost)&&nf(p.price)&&nf(p.qty))
    &&o.s.every(s=>s&&Array.isArray(s.items)&&s.items.every(i=>i&&nf(i.qty)&&nf(i.price)&&nf(i.cost))&&nf(s.total)&&nf(s.cost))
    &&o.ex.every(e=>e&&nf(e.val)&&e.date)&&o.l.every(l=>l&&nf(l.total)&&l.date)&&o.mv.every(m=>m&&nf(m.qty))
    &&(!o.ar||o.ar.every(a=>a&&nf(a.amount)&&a.dueDate))
    &&(!o.ap||o.ap.every(a=>a&&nf(a.amount)&&(a.dueDate||a.date)))
    &&(!o.cash||o.cash.every(s=>s&&nf(s.opening)&&Array.isArray(s.moves)))
    &&(!o.returns||o.returns.every(r=>r&&nf(r.amount)&&r.date));
}
function norm(o){const d=Object.assign(DEF(),o);d.cfg=Object.assign(DEF().cfg,o.cfg);delete d.cfg.doc;delete d.cfg.phone;delete d.cfg.addr;delete d.cfg.account;d.p.forEach(p=>{if(!nf(p.min))p.min=0});['c','sp','pc','rec','audit','ar','ap','cash','returns'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});return d}
function load(){let r=null;try{r=localStorage.getItem(KEY)}catch(e){return DEF()}
  if(!r)return null;
  try{const o=JSON.parse(r);if(valid(o))return norm(o)}catch(e){}
  try{localStorage.setItem(KEY+'_corrompido_'+Date.now(),r)}catch(e){}
  setTimeout(()=>toast('Os dados salvos estavam inválidos: uma cópia foi guardada e o sistema reiniciado',1),400);return DEF()}
let D=load();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){toast('Não foi possível salvar: armazenamento indisponível',1)}};
const addAudit=(action,detail)=>{D.audit=D.audit||[];D.audit.unshift({id:uid(),date:iso(),action,detail});D.audit=D.audit.slice(0,500)};

/* ---------- Utilitários ---------- */
const $=s=>document.querySelector(s);
const brl=n=>(+n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>Math.round((+v||0)*100)/100;
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const iso=()=>new Date().toISOString();
const fdt=d=>new Date(d).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const fd=d=>new Date(d).toLocaleDateString('pt-BR');
const todayStr=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const dayISO=s=>new Date(s+'T12:00:00').toISOString();
const P=id=>D.p.find(x=>x.id===id);
const byDate=a=>[...a].sort((x,y)=>y.date.localeCompare(x.date));
const addMonths=(date,months)=>{const d=new Date(date);const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+months);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d};
const cashSession=()=>D.cash.find(s=>!s.closedAt);
function cashMove(amount,reason,date){
  const session=cashSession();
  if(session)session.moves.push({date:date||iso(),amount:num(amount),reason});
}
function splitAmount(total,count,index){
  const base=Math.floor(total/count*100)/100;
  return index===count-1?num(total-base*(count-1)):base;
}
const toast=(m,err)=>{const t=$('#toast');t.textContent=m;t.className='on'+(err?' err':'');clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='',2600)};
const dlg=h=>{$('#dlg').innerHTML=h;$('#dlg').showModal()};
const closeDlg=()=>$('#dlg').close();
let cfn=null;
const cfm=(m,fn)=>{cfn=fn;dlg(`<h3>Confirmar</h3><p>${m}</p><div class="row"><button class="btn" onclick="closeDlg()">Cancelar</button><button class="btn pr" onclick="closeDlg();cfn()">Confirmar</button></div>`)};
// Modal de formulário genérico. fields: [nome, rótulo, tipo, valor, extra(select: opções | input: atributos)]
function modal(title,fields,ok,btn='Salvar'){
  const f=fields.map(([n,l,t,v,x])=>t==='select'
    ?`<label>${l}<select name="${n}">${x.map(o=>{const[a,b]=Array.isArray(o)?o:[o,o];return`<option value="${esc(a)}" ${a==v?'selected':''}>${esc(b)}</option>`}).join('')}</select></label>`
    :`<label>${l}<input name="${n}" type="${t}" value="${esc(v??'')}" ${x||''}></label>`).join('');
  dlg(`<h3>${title}</h3><form id="mf">${f}<div class="row"><button type="button" class="btn" onclick="closeDlg()">Cancelar</button><button class="btn pr">${btn}</button></div></form>`);
  $('#mf').onsubmit=e=>{e.preventDefault();if(ok(Object.fromEntries(new FormData(e.target)))!==false)closeDlg()};
}
function csv(name,head,rows){
  const c=v=>{v=typeof v==='number'?v.toFixed(2).replace('.',','):String(v??'');return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const t='\ufeff'+[head,...rows].map(r=>r.map(c).join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv;charset=utf-8'}));a.download=name+'.csv';a.click();toast('CSV exportado');
}

/* ---------- Regras de negócio (núcleo) ---------- */
// Toda alteração de estoque passa por mv(): atualiza a quantidade e registra a movimentação.
function mv(p,type,qty,reason,value,date){p.qty+=qty;D.mv.push({id:uid(),date:date||iso(),pid:p.id,name:p.name,type,qty,reason,value:num(value)})}
// Venda: custo é "congelado" em cada item (regra 4/5) e o estoque é baixado automaticamente.
function sell(cart,disc,pay,date,cid='',installments=1){
  const n=++D.seq,d=date||iso();
  cart.forEach(i=>mv(P(i.pid),'venda',-i.qty,'Venda #'+n,i.qty*i.cost,d));
  const sub=num(sum(cart,i=>i.qty*i.price));
  const sale={id:uid(),n,date:d,items:cart.map(i=>({...i})),sub,disc:num(disc),total:num(sub-disc),cost:num(sum(cart,i=>i.qty*i.cost)),pay,status:'ok',cid,installments:Math.max(1,+installments||1),fee:num(+D.cfg.cardFee||0)};
  D.s.push(sale);
  if(sale.installments>1){
    for(let i=0;i<sale.installments;i++){
      const due=addMonths(new Date(d),i+1);
      D.ar.push({id:uid(),saleId:sale.id,cid,n:sale.n,part:i+1,parts:sale.installments,amount:splitAmount(sale.total,sale.installments,i),dueDate:dayISO(due.toISOString().slice(0,10)),status:'aberta',method:'',paidAt:''});
    }
  }else if(pay==='Dinheiro')cashMove(sale.total,'Venda #'+n,d);
  return n;
}
// Prejuízo: registra a perda e baixa o estoque. Perdas NÃO viram despesa (evita duplicidade).
function lose(p,tipo,qty,unit,reason,note,date){
  const d=date||iso();
  if(p)mv(p,/danific|quebr/i.test(tipo)?'dano':'perda',-qty,tipo+(reason?': '+reason:''),qty*unit,d);
  D.l.push({id:uid(),date:d,pid:p?p.id:'',name:p?p.name:'—',tipo,qty,unit:num(unit),total:num(qty*unit),reason:reason||'',note:note||''});
}
const status=p=>p.qty<=0?['Esgotado','bad']:p.qty<=p.min?['Baixo','warn']:['OK','ok'];
const margin=p=>p.price?(p.price-p.cost)/p.price*100:0;
// Indicadores financeiros de um período (f = função filtro de data). Só vendas não canceladas.
function calc(f){
  const S=D.s.filter(s=>s.status==='ok'&&f(s.date)),E=D.ex.filter(e=>f(e.date)),L=D.l.filter(l=>f(l.date));
  const rev=sum(S,s=>s.total),cogs=sum(S,s=>s.cost),exp=sum(E.filter(e=>e.type!=='receita'),e=>e.val),oth=sum(E.filter(e=>e.type==='receita'),e=>e.val),loss=sum(L,l=>l.total);
  const fees=sum(S.filter(s=>/^Cartão/.test(s.pay||'')),s=>s.total*(+D.cfg.cardFee||0)/100);
  return{S,E,L,rev,cogs,gross:rev-cogs,exp,oth,loss,fees,disc:sum(S,s=>s.disc),net:rev-cogs+oth-exp-loss-fees};
}

/* ---------- Estado de UI e navegação ---------- */
let tab='dash',per='mes',pq='',pc='',sf='',st='',mt='',cart=[],cdisc=0,rep='vendas',rf='',rt='',rc='',finSec='resumo';
const TABS=[['dash','📊','Dashboard'],['prod','📦','Produtos'],['cli','👥','Clientes'],['est','🔄','Estoque'],['vend','🛒','Vendas'],['fin','💰','Financeiro'],['for','🏭','Fornecedores'],['comp','🧾','Compras'],['perd','🔻','Prejuízos'],['rel','📑','Relatórios'],['tut','❔','Tutorial'],['cfg','⚙️','Configurações']];
const PERS=[['dia','Hoje'],['semana','Últimos 7 dias'],['mes','Este mês'],['ano','Este ano']];
const CATX=['Despesas fixas','Aluguel','Água','Energia','Internet','Funcionários','Transporte','Embalagens','Marketing','Outras despesas'];
const TIPOL=['Produto vencido','Produto quebrado','Mercadoria danificada','Furto','Erro de estoque','Devolução não recuperável','Outros'];
const PAY=['Dinheiro','PIX','Cartão de crédito','Cartão de débito','Outros'];
function pStart(p){const n=new Date();n.setHours(0,0,0,0);if(p==='semana')n.setDate(n.getDate()-6);if(p==='mes')n.setDate(1);if(p==='ano')n.setMonth(0,1);return n}
const inP=d=>{const x=new Date(d),e=new Date();e.setHours(23,59,59,999);return x>=pStart(per)&&x<=e};
const go=t=>{tab=t;render()};
const perSel=()=>`<select onchange="per=this.value;render()">${PERS.map(([v,l])=>`<option value="${v}" ${v===per?'selected':''}>${l}</option>`).join('')}</select>`;
const cats=()=>[...new Set(D.p.map(p=>p.cat).filter(Boolean))].sort();
const opts=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
const k=(ic,l,v,c,s,fn)=>{const a=Array.isArray(v),t=a?(v[1]==='brl'?brl(v[0]):v[1]==='text'?String(v[0])+'%':String(v[0])):v;
  return`<div class="card k${fn?' click':''}" ${fn?`onclick="${fn}" tabindex="0" role="button" onkeydown="if(event.key==='Enter')${fn}"`:''}><small>${ic} ${l}</small><b class="${c||''}" ${a?`data-v="${v[0]}" data-f="${v[1]==='text'?'pct':v[1]}" data-k="${esc(l)}"`:''}>${t}</b><small>${s||'&nbsp;'}</small></div>`};

/* ---------- Gráficos (CSS/SVG, sem dependências) ---------- */
const bars=(a,fmt=brl)=>{const mx=Math.max(...a.flatMap(x=>x.v.map(Math.abs)),1);return`<div class="bars">${a.map(x=>`<div class="bar"><div class="cols">${x.v.map((v,i)=>`<i class="c${i}${v<0?' n':''}" style="height:${Math.abs(v)/mx*100}%" title="${fmt(v)}"></i>`).join('')}</div><b>${x.l}</b></div>`).join('')}</div>`};
const line=a=>{const mx=Math.max(...a.map(x=>x.v),1),w=300,h=110,pt=a.map((x,i)=>[i*w/(a.length-1||1),h-6-x.v/mx*(h-16)]);
  return`<svg viewBox="0 0 ${w} ${h+18}" class="line" role="img" aria-label="Evolução do faturamento"><polyline pathLength="1" points="${pt.map(p=>p.join(',')).join(' ')}" fill="none" stroke="var(--pr)" stroke-width="3" stroke-linejoin="round"/>${pt.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--pr)"><title>${a[i].l}: ${brl(a[i].v)}</title></circle><text x="${p[0]}" y="${h+14}" text-anchor="${i==0?'start':i==a.length-1?'end':'middle'}" font-size="10" fill="var(--mu)">${a[i].l}</text>`).join('')}</svg>`};
const hbars=a=>{const mx=Math.max(...a.map(x=>x[1]),1);return a.map(([n,v])=>`<div class="hb"><span title="${esc(n)}">${esc(n)}</span><i style="width:${v/mx*100}%"></i><b>${v}</b></div>`).join('')||'<p class="empty">Sem vendas no período</p>'};

/* ---------- DASHBOARD ---------- */
function vDash(){
  const c=calc(inP),low=D.p.filter(p=>p.qty>0&&p.qty<=p.min),out=D.p.filter(p=>p.qty<=0);
  const today=todayStr(),nextWeek=new Date();nextWeek.setDate(nextWeek.getDate()+7);const week=nextWeek.toISOString().slice(0,10);
  const openBills=[...D.ar,...D.ap].filter(x=>x.status==='aberta');
  const overdue=openBills.filter(x=>String(x.dueDate||'').slice(0,10)<today).length;
  const dueSoon=openBills.filter(x=>String(x.dueDate||'').slice(0,10)>=today&&String(x.dueDate||'').slice(0,10)<=week).length;
  const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return{l:d.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.',''),v:[calc(x=>new Date(x).toDateString()===d.toDateString()).rev]}});
  const mon=[...Array(6)].map((_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-5+i);const r=calc(x=>{x=new Date(x);return x.getMonth()===d.getMonth()&&x.getFullYear()===d.getFullYear()});return{l:d.toLocaleDateString('pt-BR',{month:'short'}).replace('.',''),rev:r.rev,net:r.net,exp:r.exp+r.loss}});
  const top={};c.S.forEach(s=>s.items.forEach(i=>top[i.name]=(top[i.name]||0)+i.qty));
  const tp=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const lowMargin=D.p.filter(p=>margin(p)<15).length;
  const priorStart=new Date(pStart(per));priorStart.setMonth(priorStart.getMonth()-1);
  const priorEnd=new Date(pStart(per));priorEnd.setMilliseconds(-1);
  const prior=calc(d=>{const x=new Date(d);return x>=priorStart&&x<=priorEnd});
  const variation=prior.rev?((c.rev-prior.rev)/prior.rev)*100:0;
  const goal=D.cfg.goal||0,goalPct=goal?Math.min(100,c.rev/goal*100):0;
  return`<div class="top"><h2>Dashboard</h2>${perSel()}</div>
  ${D.demo?`<div class="banner">Você está vendo dados de demonstração. <button class="btn" onclick="clearAll(1)">Limpar e começar do zero</button></div>`:''}
  ${D.p.length&&(!D.cfg.lastBackup||Date.now()-new Date(D.cfg.lastBackup)>7*864e5)?`<div class="banner">💾 Seus dados ficam só neste navegador. <button class="btn" onclick="backup()">Exportar backup</button></div>`:''}
  ${overdue||dueSoon?`<div class="banner">${overdue?`⚠️ ${overdue} conta(s) vencida(s).`:''} ${dueSoon?`📅 ${dueSoon} conta(s) vencem nos próximos 7 dias.`:''}<button class="btn" onclick="finSec='ap';go('fin')">Ver contas a pagar</button><button class="btn" onclick="finSec='ar';go('fin')">Ver contas a receber</button></div>`:''}
  ${!D.p.length?`<div class="card empty" style="margin-bottom:14px">Sua loja está vazia. <button class="btn pr" onclick="prodForm()">+ Cadastrar produto</button> <button class="btn" onclick="seed()">Carregar demonstração</button></div>`:''}
  <div class="cards">
  ${k('💰','Faturamento',[c.rev,'brl'],'','líquido de descontos')}${k('📈','Lucro líquido estimado',[c.net,'brl'],c.net>=0?'ok':'bad','após custos, despesas e perdas')}
  ${k('🧾','Despesas',[c.exp,'brl'],'','operacionais')}${k('🔻','Prejuízos',[c.loss,'brl'],c.loss?'bad':'',c.L.length+' registros',"go('perd')")}
  ${k('🛒','Vendas',[c.S.length,'int'],'','realizadas',"go('vend')")}${k('📦','Produtos',[D.p.length,'int'],'','cadastrados',"goProd('')")}  
  ${k('🔔','Estoque baixo',[low.length,'int'],low.length?'warn':'ok','no mínimo ou abaixo',"goProd('low')")}${k('⛔','Esgotados',[out.length,'int'],out.length?'bad':'ok','sem estoque',"goProd('out')")}
  ${k('🎯','Meta mensal',[goal||c.rev,'brl'],goal&&goalPct>=100?'ok':'',goal?goalPct.toFixed(1)+'% da meta':'Configure uma meta',"go('cfg')")}
  ${k('↗️','Variação do período',[variation,'text'],variation>=0?'ok':'bad','frente ao período anterior')}
  ${k('⚠️','Margens abaixo de 15%',[lowMargin,'int'],lowMargin?'warn':'ok','revise preços',"go('prod')")}</div>
  ${repCard()}<div class="two"><section class="card"><h3>Vendas por período (7 dias)</h3>${bars(days)}</section>
  <section class="card"><h3>Lucro líquido × Despesas+perdas (6 meses)</h3>${bars(mon.map(m=>({l:m.l,v:[m.net,m.exp]})))}<small style="color:var(--mu)">Roxo: lucro · Vermelho: despesas + perdas</small></section>
  <section class="card"><h3>Evolução do faturamento (6 meses)</h3>${line(mon.map(m=>({l:m.l,v:m.rev})))}</section>
  <section class="card"><h3>Produtos mais vendidos</h3>${hbars(tp)}</section></div>`;
}

/* ---------- PRODUTOS ---------- */
function vProd(){return`<div class="top"><h2>Produtos</h2><div class="tools"><input placeholder="Buscar nome ou SKU…" value="${esc(pq)}" oninput="pq=this.value;pRows()"><select onchange="pc=this.value;pRows()"><option value="">Todas categorias</option>${cats().map(c=>`<option ${c===pc?'selected':''}>${esc(c)}</option>`).join('')}</select><select onchange="ps=this.value;pRows()"><option value="">Todo estoque</option><option value="low" ${ps==='low'?'selected':''}>Estoque baixo</option><option value="out" ${ps==='out'?'selected':''}>Esgotados</option></select><button class="btn pr" onclick="prodForm()">+ Novo produto</button></div></div>
<div class="card tw"><table><thead><tr><th>Produto</th><th>Categoria</th><th>Custo</th><th>Venda</th><th>Margem</th><th>Estoque</th><th>Status</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`}
function pRows(){const t=pq.toLowerCase();
  $('#tb').innerHTML=D.p.filter(p=>(p.name+' '+p.sku).toLowerCase().includes(t)&&(!pc||p.cat===pc)&&(!ps||(ps==='out'?p.qty<=0:p.qty>0&&p.qty<=p.min))).map(p=>{const s=status(p);
  return`<tr><td><b>${esc(p.name)}</b><small>${esc(p.sku)}${p.sup?' · '+esc(p.sup):''}</small></td><td>${esc(p.cat)}</td><td>${brl(p.cost)}</td><td>${brl(p.price)}</td><td class="${margin(p)<0?'bad':margin(p)>=15?'ok':'warn'}">${margin(p).toFixed(1)}%<small>${brl(p.price-p.cost)}/un</small></td><td><b class="${p.qty<=0?'bad':p.qty<=p.min?'warn':'ok'}">${p.qty}</b><small>mín. ${p.min}</small></td><td><span class="tag ${s[1]}">${s[0]}</span></td>
  <td><button class="btn sm" onclick="hist('${p.id}')">Histórico</button> <button class="btn sm" onclick="printLabel('${p.id}')">Etiqueta</button> <button class="btn sm" onclick="moveForm('${p.id}','ajuste',${p.qty},'Contagem de estoque')">Ajustar estoque</button> <button class="btn sm" onclick="prodForm('${p.id}')">Editar</button> <button class="btn sm bad" onclick="delP('${p.id}')">Excluir</button></td></tr>`}).join('')||'<tr><td colspan="8" class="empty">Nenhum produto encontrado</td></tr>'}
function printLabel(id){
  const p=P(id),w=window.open('','_blank','width=360,height=260');if(!w)return toast('Permita pop-ups para imprimir etiquetas',1);
  w.document.write(`<html><body style="font-family:Arial;text-align:center;padding:18px"><b>${esc(p.name)}</b><div style="font-size:12px;margin:6px">${esc(p.sku)}</div><strong style="font-size:22px">${brl(p.price)}</strong></body></html>`);w.document.close();w.print();
}
function prodForm(id){const p=id?P(id):{name:'',sku:'',cat:'',desc:'',cost:'',price:'',qty:0,min:5,sup:''};
  modal(id?'Editar produto':'Novo produto',[['name','Nome *','text',p.name,'required'],['sku','Código / SKU *','text',p.sku,'required'],['cat','Categoria *','text',p.cat,'required list="cl"'],['desc','Descrição','text',p.desc],
  ['cost','Preço de custo (R$) *','number',p.cost,'required min="0" step="0.01"'],['price','Preço de venda (R$) *','number',p.price,'required min="0" step="0.01"'],
  ['qty',id?'Estoque atual (alterar gera um ajuste)':'Estoque inicial','number',id?p.qty:0,'min="0" step="1"'],['min','Estoque mínimo','number',p.min,'min="0" step="1"'],['sup','Fornecedor','text',p.sup]],f=>{
    const sku=f.sku.trim().toUpperCase();
    if(D.p.some(x=>x.sku===sku&&x.id!==id))return bad('Já existe um produto com este SKU');
    if(+f.price<+f.cost&&!confirm('O preço de venda é menor que o custo (margem negativa). Salvar mesmo assim?'))return false;
    const o={name:f.name.trim(),sku,cat:f.cat.trim(),desc:(f.desc||'').trim(),cost:num(f.cost),price:num(f.price),min:Math.max(0,parseInt(f.min)||0),sup:(f.sup||'').trim()};
    if(id){Object.assign(p,o);const q=parseInt(f.qty);if(q>=0&&q!==p.qty)mv(p,'ajuste',q-p.qty,'Ajuste na edição do produto',Math.abs(q-p.qty)*p.cost)}else{const n={id:uid(),date:iso(),qty:0,...o};D.p.push(n);const q=parseInt(f.qty)||0;if(q>0)mv(n,'entrada',q,'Estoque inicial',q*n.cost)}
    save();render();toast('Produto salvo ✓')});
  $('#mf').insertAdjacentHTML('beforeend',`<datalist id="cl">${cats().map(c=>`<option value="${esc(c)}">`).join('')}</datalist>`)}
function delP(id){if(D.s.some(s=>s.items.some(i=>i.pid===id)))return toast('Produto com vendas não pode ser excluído (preserva o histórico). Ajuste o estoque para zero e mantenha-o cadastrado.',1);cfm(`Excluir <b>${esc(P(id).name)}</b>? O histórico de vendas e movimentações é mantido.`,()=>{D.p=D.p.filter(p=>p.id!==id);cart=cart.filter(i=>i.pid!==id);save();render();toast('Produto excluído')})}
const TM={entrada:'Entrada',saida:'Saída',ajuste:'Ajuste',perda:'Perda',dano:'Danificado',venda:'Venda',cancelamento:'Cancelamento'};
function hist(id){const p=P(id);dlg(`<h3>Histórico · ${esc(p.name)}</h3><div style="max-height:55vh;overflow:auto">${byDate(D.mv.filter(m=>m.pid===id)).map(m=>`<div class="li"><span>${TM[m.type]} <b class="${m.qty<0?'bad':'ok'}">${m.qty>0?'+':''}${m.qty}</b><small>${fdt(m.date)} · ${esc(m.reason)}</small></span><span>${brl(m.value)}</span></div>`).join('')||'<p class="empty">Sem movimentações</p>'}</div><div class="row"><button class="btn" onclick="closeDlg()">Fechar</button></div>`)}

/* ---------- ESTOQUE ---------- */
function vEst(){const L=byDate(D.mv).filter(m=>!mt||m.type===mt).slice(0,200);
  return`<div class="top"><h2>Controle de estoque</h2><div class="tools"><select onchange="mt=this.value;render()"><option value="">Todos os tipos</option>${Object.entries(TM).map(([v,l])=>`<option value="${v}" ${v===mt?'selected':''}>${l}</option>`).join('')}</select><button class="btn pr" onclick="moveForm()">+ Nova movimentação</button></div></div>
  <div class="card tw"><table><thead><tr><th>Data</th><th>Produto</th><th>Tipo</th><th>Qtd</th><th>Motivo</th><th>Valor</th></tr></thead><tbody>${L.map(m=>`<tr><td>${fdt(m.date)}</td><td>${esc(m.name)}</td><td>${TM[m.type]}</td><td class="${m.qty<0?'bad':'ok'}"><b>${m.qty>0?'+':''}${m.qty}</b></td><td>${esc(m.reason)}</td><td>${brl(m.value)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">Sem movimentações</td></tr>'}</tbody></table></div>`}
function moveForm(pid,type,qty,reason){
  if(!D.p.length)return toast('Cadastre um produto primeiro',1);
  modal('Movimentação de estoque',[['pid','Produto','select',pid||'',D.p.map(p=>[p.id,`${p.name} (${p.qty} un.)`])],['type','Tipo','select',type||'entrada',[['entrada','Entrada de mercadoria'],['saida','Saída de mercadoria'],['ajuste','Ajuste (informe a NOVA quantidade total)'],['perda','Registro de perda'],['dano','Produto danificado']]],
  ['qty','Quantidade','number',qty??'','required min="0" step="1"'],['reason','Motivo *','text',reason||'','required'],['value','Valor total (opcional)','number','','min="0" step="0.01"']],f=>{
    const p=P(f.pid),q=parseInt(f.qty);
    if(!p||isNaN(q)||q<0||(f.type!=='ajuste'&&q<1))return bad('Informe uma quantidade válida');
    if(f.type==='ajuste'){const d=q-p.qty;if(!d)return bad('A quantidade já é '+q);mv(p,'ajuste',d,f.reason.trim(),Math.abs(d)*p.cost)}
    else if(f.type==='entrada')mv(p,'entrada',q,f.reason.trim(),f.value!==''?+f.value:q*p.cost);
    else{if(q>p.qty)return bad(`Estoque insuficiente: há apenas ${p.qty} un.`);
      if(f.type==='saida')mv(p,'saida',-q,f.reason.trim(),f.value!==''?+f.value:q*p.cost);
      else lose(p,f.type==='dano'?'Produto danificado':'Erro de estoque',q,f.value!==''?+f.value/q:p.cost,f.reason.trim(),'')}
    save();render();toast('Movimentação registrada ✓')})}

/* ---------- VENDAS ---------- */
const sub=()=>sum(cart,i=>i.qty*i.price);
function vVend(){const av=D.p.filter(p=>p.qty>0),sp=P(selP)&&P(selP).qty>0?P(selP):av[0],sel=(v,x)=>v===x?'selected':'';
  return`<div class="top"><h2>Vendas</h2></div><div class="two"><section class="card"><h3>Adicionar produto</h3>
  <label>Leitor de código / SKU<input id="scanSku" placeholder="Escaneie ou digite o SKU e pressione Enter" onkeydown="if(event.key==='Enter'){event.preventDefault();scanSku()}"></label>
  <label>Produto<select id="sp" onchange="selP=this.value;spPrice()">${av.map(p=>`<option value="${p.id}" ${sel(sp&&sp.id,p.id)}>${esc(p.name)} (${p.qty})</option>`).join('')||'<option value="">Sem estoque</option>'}</select></label>
  <div class="g2"><label>Preço unit.<input id="spr" type="number" min="0" step="0.01" value="${sp?sp.price:''}"></label><label>Quantidade<input id="sq" type="number" min="1" value="1"></label></div>
  <div class="g2"><label>Cliente<select id="sc" onchange="selC=this.value"><option value="">Consumidor não identificado</option>${(D.c||[]).map(c=>`<option value="${c.id}" ${c.id===selC?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><label>Parcelas<select id="sins" onchange="selInst=+this.value">${[1,2,3,4,5,6,10,12].map(n=>`<option value="${n}" ${n===selInst?'selected':''}>${n}x</option>`).join('')}</select></label></div>
  <button class="btn wide" onclick="addCart()">+ Adicionar ao carrinho</button></section>
  <section class="card"><h3>Carrinho</h3>${cart.map((i,n)=>`<div class="li${n===flash?' new':''}" id="ci${n}"><span>${i.qty}× ${esc(i.name)}<small>${brl(i.price)} cada</small></span><span>${brl(i.qty*i.price)} <button class="btn sm bad" aria-label="Remover item" onclick="rmCart(${n})">✕</button></span></div>`).join('')||'<p class="empty">Nenhum item adicionado</p>'}
  <div class="g2" style="margin-top:10px"><label>Desconto (R$)<input type="number" min="0" step="0.01" value="${cdisc||''}" oninput="cdisc=+this.value||0;tot()"></label><label>Pagamento<select id="pay" onchange="payS=this.value">${opts(PAY,payS)}</select></label></div>
  <div class="total"><span>Total</span><b id="tot">${brl(Math.max(0,sub()-cdisc))}</b></div><button class="btn pr wide" onclick="finish()">Finalizar venda</button></section></div>
  <section class="card"><div class="top"><h3 style="margin:0">Histórico de vendas</h3><div class="tools"><input placeholder="Buscar nº ou produto…" value="${esc(vq)}" oninput="vq=this.value;vlim=30;hRows()">
  <select onchange="vp=this.value;vlim=30;hRows()"><option value="">Todos pagamentos</option>${opts(PAY,vp)}</select>
  <select onchange="vs=this.value;vlim=30;hRows()"><option value="">Todas</option><option value="ok" ${sel(vs,'ok')}>Ativas</option><option value="cancelada" ${sel(vs,'cancelada')}>Canceladas</option></select>
  <select onchange="vo=this.value;hRows()"><option value="">Mais recentes</option><option value="v" ${sel(vo,'v')}>Maior valor</option><option value="l" ${sel(vo,'l')}>Maior lucro</option></select>
  <input type="date" value="${sf}" onchange="sf=this.value;vlim=30;hRows()"><input type="date" value="${st}" onchange="st=this.value;vlim=30;hRows()"><button class="btn" onclick="hCsv()">⬇ CSV</button></div></div>
  <div id="hsum" class="cards"></div><div class="tw"><table><thead><tr><th>Venda</th><th>Itens</th><th>Pagamento</th><th>Total</th><th>Lucro</th><th></th></tr></thead><tbody id="hb"></tbody></table></div><div id="hmore" class="row" style="justify-content:center"></div></section>`}
const spPrice=()=>{const p=P($('#sp').value);if(p)$('#spr').value=p.price};
function scanSku(){
  const field=$('#scanSku'),code=field.value.trim().toUpperCase(),p=D.p.find(x=>x.sku.toUpperCase()===code);
  if(!p)return toast('SKU não encontrado',1);
  if(p.qty<1)return toast('Produto sem estoque',1);
  $('#sp').value=p.id;selP=p.id;spPrice();$('#sq').value=1;field.value='';addCart();
}
const tot=()=>$('#tot').textContent=brl(Math.max(0,sub()-cdisc));
function addCart(){const p=P($('#sp').value),q=parseInt($('#sq').value),pr=+$('#spr').value;
  if(!p)return toast('Selecione um produto',1);if(!(q>=1))return toast('Quantidade inválida',1);if(!(pr>=0)||$('#spr').value==='')return toast('Preço inválido',1);
  const c=cart.find(i=>i.pid===p.id&&i.price===pr);if((cart.filter(i=>i.pid===p.id).reduce((t,i)=>t+i.qty,0))+q>p.qty)return toast(`Estoque insuficiente: disponível ${p.qty} un.`,1);
  if(c)c.qty+=q;else cart.push({pid:p.id,name:p.name,sku:p.sku,cat:p.cat,qty:q,price:pr,cost:p.cost});flash=c?cart.indexOf(c):cart.length-1;render();flash=-1}
function finish(){
  if(!cart.length)return toast('Adicione produtos à venda',1);
  if(cdisc<0||cdisc>sub())return toast('Desconto inválido: não pode ser maior que o subtotal',1);
  for(const i of cart){const p=P(i.pid),t=sum(cart.filter(x=>x.pid===i.pid),x=>x.qty);if(!p||p.qty<t)return toast('Estoque insuficiente: '+i.name,1)}
  const cid=$('#sc')?.value||'',installments=+$('#sins')?.value||1,customer=(D.c||[]).find(c=>c.id===cid),total=num(sub()-cdisc);
  if(installments>1&&customer&&customer.limit>0){
    const outstanding=sum(D.ar.filter(a=>a.cid===cid&&a.status==='aberta'),a=>a.amount);
    if(outstanding+total>customer.limit)return toast('Venda excede o limite de crédito disponível do cliente',1);
  }
  const tt=sub()-cdisc,cs=sum(cart,i=>i.qty*i.cost),n=sell(cart,cdisc,$('#pay').value,undefined,cid,installments);cart=[];cdisc=0;addAudit('Venda registrada','Venda #'+n+' - '+brl(tt));save();render();
  toast(tt<cs?`Venda #${n} registrada COM PREJUÍZO`:`Venda #${n} registrada ✓`,tt<cs)}
function saleDet(id){const s=D.s.find(x=>x.id===id),customer=(D.c||[]).find(c=>c.id===s.cid),statusTag=s.status==='ok'?'':s.status==='devolvida'?'<span class="tag warn">devolvida</span>':'<span class="tag bad">cancelada</span>';dlg(`<h3>Venda #${s.n} ${statusTag}</h3><p style="color:var(--mu)">${fdt(s.date)} · ${esc(s.pay)} · ${s.installments||1}x${customer?' · '+esc(customer.name):''}</p>${s.items.map(i=>`<div class="li"><span>${i.qty}× ${esc(i.name)}<small>${brl(i.price)} · custo ${brl(i.cost)}</small></span><b>${brl(i.qty*i.price)}</b></div>`).join('')}
  <div class="li"><span>Subtotal</span><span>${brl(s.sub)}</span></div><div class="li"><span>Desconto</span><span>− ${brl(s.disc)}</span></div><div class="li"><span>Custo dos produtos</span><span>${brl(s.cost)}</span></div><div class="li"><b>Total</b><b>${brl(s.total)}</b></div>  <div class="li"><span>Lucro bruto</span><b class="${s.total-s.cost<0?'bad':'ok'}">${brl(s.total-s.cost)}</b></div><div class="row">${s.status==='ok'?`<button class="btn bad" onclick="closeDlg();returnSale('${s.id}')">Registrar devolução</button>`:''}<button class="btn" onclick="printReceipt('${s.id}')">Imprimir recibo</button><button class="btn" onclick="closeDlg()">Fechar</button></div>`)}
function returnSale(id){
  const s=D.s.find(x=>x.id===id);if(!s||s.status!=='ok')return toast('Venda indisponível para devolução',1);
  const items=s.items.map((i,n)=>[String(n),`${i.name} (${i.qty} un. disponíveis)`]);
  modal('Registrar devolução',[['itemIndex','Produto','select',items[0]?.[0]||'',items],['qty','Quantidade devolvida','number',1,'required min="1" step="1"'],['reason','Motivo','text','','required']],f=>{
    const i=s.items[+f.itemIndex],q=parseInt(f.qty);
    if(!i||q<1||q>i.qty)return bad('Quantidade de devolução inválida');
    const gross=num(i.price*q),refund=num(gross*(s.sub?s.total/s.sub:1)),discountShare=s.sub?num(s.disc*gross/s.sub):0,cost=num(i.cost*q),p=P(i.pid);
    i.qty-=q;if(p)mv(p,'entrada',q,'Devolução da venda #'+s.n,cost);
    s.sub=num(Math.max(0,s.sub-gross));s.disc=num(Math.max(0,s.disc-discountShare));s.total=num(Math.max(0,s.sub-s.disc));s.cost=num(Math.max(0,s.cost-cost));
    if(i.qty===0)s.items.splice(+f.itemIndex,1);
    if(!s.items.length)s.status='devolvida';
    const rec={id:uid(),saleId:s.id,date:iso(),name:i.name,qty:q,amount:refund,reason:f.reason.trim()};D.returns.push(rec);
    const open=byDate(D.ar.filter(a=>a.saleId===id&&a.status==='aberta')).reverse();let remaining=refund;
    open.forEach(a=>{if(remaining<=0)return;const reduction=Math.min(a.amount,remaining);a.amount=num(a.amount-reduction);remaining=num(remaining-reduction);if(a.amount===0)a.status='cancelada'});
    if(s.pay==='Dinheiro'&&s.installments===1)cashMove(-refund,'Devolução da venda #'+s.n);
    addAudit('Devolução registrada',`${q} ${i.name} - ${brl(refund)}`);save();render();toast('Devolução registrada ✓');
  });
}
function printReceipt(id){const s=D.s.find(x=>x.id===id),customer=(D.c||[]).find(c=>c.id===s.cid);
  const w=window.open('','_blank','width=420,height=600');if(!w)return toast('Permita pop-ups para imprimir',1);
  w.document.write(`<html><body><style>body{font-family:Arial;padding:20px}.li{display:flex;justify-content:space-between;border-bottom:1px dotted #999;padding:6px 0}</style><h2 style="text-align:center">${esc(D.cfg.name)}</h2><p>Venda #${s.n}<br>${fdt(s.date)}<br>${customer?'Cliente: '+esc(customer.name)+'<br>':''}${esc(s.pay)} · ${s.installments||1}x</p>${s.items.map(i=>`<div class="li"><span>${i.qty}× ${esc(i.name)}</span><b>${brl(i.qty*i.price)}</b></div>`).join('')}<div class="li"><b>Total</b><b>${brl(s.total)}</b></div></body></html>`);w.document.close();w.print()}
function cancelS(id){cfm('Cancelar esta venda? Os produtos voltam ao estoque e os indicadores são ajustados.',()=>{const s=D.s.find(x=>x.id===id);
  s.items.forEach(i=>{const p=P(i.pid);if(p)mv(p,'cancelamento',i.qty,'Cancelamento da venda #'+s.n,i.qty*i.cost)});
  D.ar.filter(a=>a.saleId===id).forEach(a=>{if(a.status==='paga')cashMove(-a.amount,'Estorno da venda #'+s.n);a.status='cancelada'});
  if(s.pay==='Dinheiro'&&s.installments===1)cashMove(-s.total,'Estorno da venda #'+s.n);
  s.status='cancelada';addAudit('Venda cancelada','Venda #'+s.n);save();render();toast('Venda cancelada; estoque restaurado')})}

/* ---------- FINANCEIRO ---------- */
function vFin(){
  const c=calc(inP);
  const tabs=[['resumo','Resumo'],['ar','A receber'],['ap','A pagar'],['cash','Caixa']];
  const links=tabs.map(([id,label])=>`<button class="btn ${finSec===id?'pr':''}" onclick="finSec='${id}';render()">${label}</button>`).join('');
  const content=finSec==='ar'?vAR():finSec==='ap'?vAP():finSec==='cash'?vCash():vFinSummary(c);
  return`<div class="top"><h2>Financeiro</h2><div class="tools">${finSec==='resumo'?perSel():''}<button class="btn pr" onclick="exForm()">+ Lançamento</button></div></div><div class="tools" style="margin-bottom:14px">${links}</div>${content}`;
}
function vFinSummary(c){
  const E=byDate(c.E);
  return`<div class="cards">${k('💰','Receita (vendas)',brl(c.rev),'ok')}${k('📦','Custo das mercadorias',brl(c.cogs))}${k('📈','Lucro bruto',brl(c.gross),c.gross>=0?'ok':'bad')}${k('🧾','Despesas',brl(c.exp),'bad')}${k('💳','Taxas de cartão',brl(c.fees),'bad')}${k('🔻','Prejuízos',brl(c.loss),'bad')}${k('✅','Lucro líquido',brl(c.net),c.net>=0?'ok':'bad')}</div>
  <div class="two"><section class="card dre"><h3>Resultado do período</h3><div><span>Vendas (após descontos)</span><b class="ok">${brl(c.rev)}</b></div><div><span>(−) Custo das mercadorias vendidas</span><b class="bad">${brl(c.cogs)}</b></div><div class="s"><span>Lucro bruto</span><b class="${c.gross>=0?'ok':'bad'}">${brl(c.gross)}</b></div><div><span>(+) Outras receitas</span><b class="ok">${brl(c.oth)}</b></div><div><span>(−) Despesas operacionais</span><b class="bad">${brl(c.exp)}</b></div><div><span>(−) Taxas de cartão</span><b class="bad">${brl(c.fees)}</b></div><div><span>(−) Prejuízos e perdas</span><b class="bad">${brl(c.loss)}</b></div><div class="s"><span>Lucro líquido estimado</span><b class="${c.net>=0?'ok':'bad'}">${brl(c.net)}</b></div></section>
  <section class="card tw"><h3>Lançamentos</h3><table><tbody>${E.map(e=>`<tr><td>${esc(e.desc)}<small>${esc(e.cat)} · ${fd(e.date)}</small></td><td class="${e.type==='receita'?'ok':'bad'}"><b>${e.type==='receita'?'+':'−'}${brl(e.val)}</b></td><td><button class="btn sm bad" onclick="delEx('${e.id}')">✕</button></td></tr>`).join('')||'<tr><td class="empty">Nenhum lançamento no período</td></tr>'}</tbody></table></section></div>`;
}
function vAR(){
  const rows=[...D.ar].sort((a,b)=>String(b.dueDate||'').localeCompare(String(a.dueDate||''))).filter(a=>a.status!=='cancelada').map(a=>{const s=D.s.find(x=>x.id===a.saleId),c=(D.c||[]).find(x=>x.id===a.cid),late=a.status==='aberta'&&new Date(a.dueDate)<new Date(todayStr()+'T00:00:00');
    return`<tr><td>${fd(a.dueDate)} ${late?'<span class="tag bad">Atrasada</span>':''}</td><td>${esc(c?.name||a.desc||'Cliente não identificado')}</td><td>${a.n==='—'?'Lançamento':'Venda #'+(s?.n||a.n)}${a.part?` · ${a.part}/${a.parts}`:''}</td><td>${brl(a.amount)}</td><td><span class="tag ${a.status==='paga'?'ok':late?'bad':'warn'}">${a.status==='paga'?'Recebida':'Em aberto'}</span></td><td>${a.status==='aberta'?`<button class="btn sm pr" onclick="settleAR('${a.id}')">Baixar</button>`:''}</td></tr>`;
  });
  return`<section class="card tw"><h3>Contas a receber</h3><table><thead><tr><th>Vencimento</th><th>Cliente</th><th>Origem</th><th>Valor</th><th>Situação</th><th></th></tr></thead><tbody>${rows.join('')||'<tr><td colspan="6" class="empty">Nenhuma conta a receber</td></tr>'}</tbody></table></section>`;
}
function vAP(){
  const rows=[...D.ap].sort((a,b)=>String(b.dueDate||b.date||'').localeCompare(String(a.dueDate||a.date||''))).map(a=>{const late=a.status==='aberta'&&new Date(a.dueDate||a.date)<new Date(todayStr()+'T00:00:00');
    return`<tr><td>${fd(a.dueDate||a.date)} ${late?'<span class="tag bad">Atrasada</span>':''}</td><td>${esc(a.desc)}</td><td>${esc(a.cat||'')}</td><td>${brl(a.amount)}</td><td><span class="tag ${a.status==='paga'?'ok':late?'bad':'warn'}">${a.status==='paga'?'Paga':'Em aberto'}</span></td><td>${a.status==='aberta'?`<button class="btn sm pr" onclick="settleAP('${a.id}')">Baixar</button>`:''}</td></tr>`;
  });
  return`<section class="card tw"><h3>Contas a pagar</h3><table><thead><tr><th>Vencimento</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th>Situação</th><th></th></tr></thead><tbody>${rows.join('')||'<tr><td colspan="6" class="empty">Nenhuma conta a pagar</td></tr>'}</tbody></table></section>`;
}
function vCash(){
  const s=cashSession(),expected=s?s.opening+sum(s.moves,m=>m.amount):0;
  return`<div class="cards">${k('💵','Caixa esperado',brl(expected),s?'ok':'','dinheiro no caixa')}${k('🔄','Movimentos',s?s.moves.length:0,'',s?'sessão aberta':'sem sessão ativa')}</div>
  ${s?`<section class="card"><h3>Caixa aberto desde ${fdt(s.openedAt)}</h3><p>Saldo inicial: ${brl(s.opening)} · Saldo esperado: <b class="ok">${brl(expected)}</b></p><div class="tools"><button class="btn" onclick="cashAdjust()">Sangria / suprimento</button><button class="btn bad" onclick="closeCash()">Fechar caixa</button></div><div class="tw"><table><thead><tr><th>Data</th><th>Movimento</th><th>Valor</th></tr></thead><tbody>${s.moves.map(m=>`<tr><td>${fdt(m.date)}</td><td>${esc(m.reason)}</td><td class="${m.amount>=0?'ok':'bad'}">${brl(m.amount)}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">Sem movimentos nesta sessão</td></tr>'}</tbody></table></div></section>`:`<section class="card"><h3>Nenhum caixa aberto</h3><p>Abra uma sessão e informe o valor inicial antes de começar a registrar recebimentos em dinheiro.</p><button class="btn pr" onclick="openCash()">Abrir caixa</button></section>`}
  <section class="card" style="margin-top:14px"><h3>Fechamentos anteriores</h3>${D.cash.filter(x=>x.closedAt).slice().reverse().slice(0,10).map(x=>`<div class="li"><span>${fdt(x.closedAt)}<small>Esperado ${brl(x.expected)} · contado ${brl(x.closing)}</small></span><b class="${x.difference===0?'ok':'warn'}">${brl(x.difference)}</b></div>`).join('')||'<p class="empty">Nenhum fechamento registrado</p>'}</section>`;
}
function settleAR(id){
  const a=D.ar.find(x=>x.id===id);if(!a)return;
  modal('Baixar recebimento',[['method','Forma de recebimento','select','PIX',PAY]],f=>{
    a.status='paga';a.method=f.method;a.paidAt=iso();if(f.method==='Dinheiro')cashMove(a.amount,'Recebimento '+(a.n==='—'?a.desc:'venda #'+a.n));
    addAudit('Recebimento baixado',brl(a.amount));save();render();toast('Recebimento baixado ✓');
  });
}
function settleAP(id){
  const a=D.ap.find(x=>x.id===id);if(!a)return;
  modal('Baixar pagamento',[['method','Forma de pagamento','select','PIX',PAY]],f=>{
    a.status='paga';a.method=f.method;a.paidAt=iso();if(f.method==='Dinheiro')cashMove(-a.amount,'Pagamento '+a.desc);
    if(a.purchaseId){const purchase=D.pc.find(p=>p.id===a.purchaseId);if(purchase)purchase.status='pago'}
    addAudit('Pagamento baixado',brl(a.amount)+' · '+a.desc);save();render();toast('Pagamento baixado ✓');
  });
}
function openCash(){
  if(cashSession())return toast('Já existe um caixa aberto',1);
  modal('Abrir caixa',[['opening','Valor inicial (R$)','number',0,'required min="0" step="0.01"']],f=>{
    const opening=num(f.opening);if(opening<0)return bad('Valor inicial inválido');
    D.cash.push({id:uid(),openedAt:iso(),opening,moves:[],closedAt:'',expected:0,closing:0,difference:0});
    addAudit('Caixa aberto',brl(opening));save();render();
  });
}
function cashAdjust(){
  modal('Sangria ou suprimento',[['direction','Tipo','select','out',[['out','Sangria (retirada)'],['in','Suprimento (entrada)']]],['amount','Valor (R$)','number','','required min="0.01" step="0.01"'],['reason','Motivo','text','','required']],f=>{
    const amount=num(f.amount);if(amount<=0)return bad('Informe um valor maior que zero');
    cashMove(f.direction==='in'?amount:-amount,f.reason.trim());save();render();toast('Movimento de caixa registrado');
  });
}
function closeCash(){
  const s=cashSession();if(!s)return;
  modal('Fechar caixa',[['closing','Dinheiro contado (R$)','number','','required min="0" step="0.01"']],f=>{
    const closing=num(f.closing);if(closing<0)return bad('Valor contado inválido');
    s.expected=s.opening+sum(s.moves,m=>m.amount);s.closing=closing;s.difference=num(closing-s.expected);s.closedAt=iso();
    addAudit('Caixa fechado','Diferença: '+brl(s.difference));save();render();toast('Caixa fechado');
  });
}
function exForm(){modal('Novo lançamento',[['type','Tipo de movimentação','select','despesa',[['despesa','Despesa'],['receita','Outra receita']]],['desc','Descrição *','text','','required'],['cat','Categoria','select','Despesas fixas',CATX],['val','Valor (R$) *','number','','required min="0.01" step="0.01"'],['date','Data *','date',todayStr(),'required'],['account','Conta','select','Caixa',[['Caixa','Caixa'],['Banco','Banco'],['Cartão','Cartão']]],['paymentStatus','Situação','select','paga',[['paga','Pago/recebido'],['a_pagar','A pagar/receber']]],['dueDate','Vencimento','date',todayStr(),''],['recurring','Recorrência','select','none',[['none','Não repetir'],['mensal','Mensal']]]],f=>{
  if(!(+f.val>0))return bad('Informe um valor maior que zero');
  const expId=uid();D.ex.push({id:expId,type:f.type,desc:f.desc.trim(),cat:f.cat,val:num(f.val),date:dayISO(f.date),account:f.account});
  if(f.paymentStatus==='a_pagar'){
    const item={id:uid(),sourceId:expId,desc:f.desc.trim(),cat:f.cat,amount:num(f.val),dueDate:dayISO(f.dueDate),status:'aberta',method:'',source:'lancamento'};
    if(f.type==='receita')D.ar.push({...item,cid:'',saleId:'',n:'—'});else D.ap.push(item);
  }else if(f.account==='Caixa')cashMove(f.type==='receita'?num(f.val):-num(f.val),f.desc.trim(),dayISO(f.date));
  if(f.type==='despesa'&&f.recurring==='mensal'){const rid=uid();D.ex[D.ex.length-1].recurringId=rid;D.rec.push({id:rid,desc:f.desc.trim(),cat:f.cat,val:num(f.val),account:f.account,paymentStatus:f.paymentStatus,day:+(f.dueDate||f.date).slice(8,10),active:true,lastMonth:f.date.slice(0,7)})}
  addAudit('Lançamento criado',f.desc.trim()+' - '+brl(f.val));save();render();toast('Lançamento salvo ✓')})}
const delEx=id=>cfm('Excluir este lançamento?',()=>{const e=D.ex.find(x=>x.id===id);D.ex=D.ex.filter(x=>x.id!==id);D.ap=D.ap.filter(x=>x.sourceId!==id||x.status==='paga');D.ar=D.ar.filter(x=>x.sourceId!==id||x.status==='paga');if(e&&e.recurringId)D.rec=D.rec.map(r=>r.id===e.recurringId?{...r,active:false}:r);save();render()});

/* ---------- PREJUÍZOS ---------- */
function vPerd(){const c=calc(inP),L=byDate(c.L),neg=D.s.filter(s=>s.status==='ok'&&inP(s.date)&&s.total<s.cost);
  return`<div class="top"><h2>Prejuízos e perdas</h2><div class="tools">${perSel()}<button class="btn pr" onclick="lossForm()">+ Registrar perda</button></div></div>
  <div class="cards">${k('🔻','Total de perdas',brl(c.loss),'bad',c.L.length+' registros')}${k('⚠️','Vendas com prejuízo',neg.length,neg.length?'warn':'ok','já refletidas no lucro bruto')}</div>
  <div class="card tw"><table><thead><tr><th>Data</th><th>Produto</th><th>Tipo</th><th>Qtd</th><th>Custo unit.</th><th>Total</th><th>Motivo</th><th></th></tr></thead><tbody>${L.map(l=>`<tr><td>${fdt(l.date)}</td><td>${esc(l.name)}</td><td>${esc(l.tipo)}</td><td>${l.qty}</td><td>${brl(l.unit)}</td><td class="bad"><b>${brl(l.total)}</b></td><td>${esc(l.reason)}${l.note?`<small>${esc(l.note)}</small>`:''}</td><td><button class="btn sm bad" onclick="undoL('${l.id}')">Desfazer</button></td></tr>`).join('')||'<tr><td colspan="8" class="empty">Nenhum prejuízo no período</td></tr>'}</tbody></table></div>`}
function lossForm(){modal('Registrar prejuízo',[['pid','Produto','select','',[['','— Sem produto (valor manual) —'],...D.p.filter(p=>p.qty>0).map(p=>[p.id,`${p.name} (${p.qty} em estoque)`])]],['tipo','Tipo de prejuízo','select','Produto danificado',TIPOL],['qty','Quantidade','number',1,'required min="1" step="1"'],['unit','Custo unitário (R$) — vazio = custo do produto','number','','min="0" step="0.01"'],['reason','Motivo *','text','','required'],['note','Observações','text','']],f=>{
  const p=f.pid?P(f.pid):null,q=parseInt(f.qty);if(!(q>=1))return bad('Quantidade inválida');
  if(p&&q>p.qty)return bad(`Quantidade maior que o estoque (${p.qty})`);
  const u=f.unit!==''?+f.unit:p?p.cost:NaN;if(!(u>=0))return bad('Informe o custo unitário');
  lose(p,f.tipo,q,u,f.reason.trim(),f.note.trim());save();render();toast('Prejuízo registrado ✓')})}
const undoL=id=>cfm('Desfazer este registro? Os itens voltam ao estoque.',()=>{const l=D.l.find(x=>x.id===id),p=P(l.pid);if(p)mv(p,'ajuste',l.qty,'Estorno de prejuízo',l.total);D.l=D.l.filter(x=>x.id!==id);save();render()});

/* ---------- RELATÓRIOS ---------- */
const R=d=>(!rf||new Date(d)>=new Date(rf+'T00:00:00'))&&(!rt||new Date(d)<=new Date(rt+'T23:59:59'));
function agg(){const m={};D.s.filter(s=>s.status==='ok'&&R(s.date)).forEach(s=>s.items.forEach(i=>{if(rc&&i.cat!==rc)return;const a=m[i.pid]=m[i.pid]||{n:i.name,sku:i.sku,q:0,r:0,c:0};a.q+=i.qty;a.r+=i.qty*i.price;a.c+=i.qty*i.cost}));return Object.values(m)}
const REP={
 vendas:['Vendas por período',()=>[['Nº','Data','Itens','Pagamento','Desconto','Total','Custo','Lucro bruto','Status'],D.s.filter(s=>R(s.date)&&(!rc||s.items.some(i=>i.cat===rc))).map(s=>[String(s.n),fdt(s.date),s.items.map(i=>i.qty+'x '+i.name).join(', '),s.pay,s.disc,s.total,s.cost,s.total-s.cost,s.status])]],
 mais:['Produtos mais vendidos',()=>[['Produto','SKU','Qtd vendida','Receita*'],agg().sort((a,b)=>b.q-a.q).map(a=>[a.n,a.sku,String(a.q),a.r])]],
 menos:['Produtos menos vendidos',()=>[['Produto','SKU','Qtd vendida','Receita*'],[...D.p.filter(p=>!rc||p.cat===rc).map(p=>{const a=agg().find(x=>x.sku===p.sku);return[p.name,p.sku,String(a?a.q:0),a?a.r:0]})].sort((a,b)=>+a[2]-+b[2])]],
 lucro:['Lucro por produto',()=>[['Produto','SKU','Qtd','Receita*','Custo','Lucro*'],agg().sort((a,b)=>(b.r-b.c)-(a.r-a.c)).map(a=>[a.n,a.sku,String(a.q),a.r,a.c,a.r-a.c])]],
 desp:['Despesas por categoria',()=>{const m={};D.ex.filter(e=>e.type!=='receita'&&R(e.date)&&(!rc||e.cat===rc)).forEach(e=>m[e.cat]=(m[e.cat]||0)+e.val);return[['Categoria','Total'],Object.entries(m).sort((a,b)=>b[1]-a[1])]}],
 prej:['Histórico de prejuízos',()=>[['Data','Produto','Tipo','Qtd','Custo unit.','Total','Motivo'],byDate(D.l).filter(l=>R(l.date)).map(l=>[fdt(l.date),l.name,l.tipo,String(l.qty),l.unit,l.total,l.reason])]],
 mov:['Movimentações de estoque',()=>[['Data','Produto','Tipo','Qtd','Motivo','Valor'],byDate(D.mv).filter(m=>R(m.date)&&(!rc||(P(m.pid)||{}).cat===rc)).map(m=>[fdt(m.date),m.name,TM[m.type],String(m.qty),m.reason,m.value])]],
 mensal:['Resultado financeiro mensal',()=>{const ms=new Set([...D.s,...D.ex,...D.l].filter(x=>R(x.date)).map(x=>mk(x.date)));return[['Mês','Receita','Custo','Lucro bruto','Outras receitas','Despesas','Prejuízos','Lucro líquido'],[...ms].sort().reverse().map(m=>{const c=calc(d=>mk(d)===m&&R(d));return[m.split('-').reverse().join('/'),c.rev,c.cogs,c.gross,c.oth,c.exp,c.loss,c.net]})]}],
 ar:['Contas a receber',()=>[['Vencimento','Origem','Cliente','Parcela','Valor','Situação'],[...D.ar].sort((a,b)=>String(b.dueDate||'').localeCompare(String(a.dueDate||''))).filter(a=>R(a.dueDate)&&a.status!=='cancelada').map(a=>[fd(a.dueDate),a.n==='—'?a.desc:'Venda #'+a.n,(D.c||[]).find(c=>c.id===a.cid)?.name||'—',a.part?a.part+'/'+a.parts:'—',a.amount,a.status])]],
 ap:['Contas a pagar',()=>[['Vencimento','Descrição','Categoria','Valor','Situação'],[...D.ap].sort((a,b)=>String(b.dueDate||b.date||'').localeCompare(String(a.dueDate||a.date||''))).filter(a=>R(a.dueDate||a.date)).map(a=>[fd(a.dueDate||a.date),a.desc,a.cat||'',a.amount,a.status])]],
 devol:['Devoluções',()=>[['Data','Produto','Qtd.','Valor devolvido','Motivo'],byDate(D.returns).filter(r=>R(r.date)).map(r=>[fdt(r.date),r.name,String(r.qty),r.amount,r.reason])]]};
function reportChartData(){
  const values={};
  const add=(label,value)=>{values[label]=(values[label]||0)+Math.max(0,+value||0)};
  let title='Distribuição';
  if(rep==='vendas'){
    title='Vendas por forma de pagamento';
    D.s.filter(s=>s.status==='ok'&&R(s.date)&&(!rc||s.items.some(i=>i.cat===rc))).forEach(s=>add(s.pay,s.total));
  }else if(['mais','menos','lucro'].includes(rep)){
    title=rep==='lucro'?'Lucro bruto por produto':'Unidades vendidas por produto';
    agg().forEach(x=>add(x.n,rep==='lucro'?x.r-x.c:x.q));
  }else if(rep==='desp'){
    title='Despesas por categoria';
    D.ex.filter(e=>e.type!=='receita'&&R(e.date)&&(!rc||e.cat===rc)).forEach(e=>add(e.cat,e.val));
  }else if(rep==='prej'){
    title='Perdas por tipo';
    D.l.filter(l=>R(l.date)).forEach(l=>add(l.tipo,l.total));
  }else if(rep==='ar'){
    title='Contas a receber por situação';
    D.ar.filter(a=>R(a.dueDate)&&a.status!=='cancelada').forEach(a=>add(a.status==='paga'?'Recebida':'Em aberto',a.amount));
  }else if(rep==='ap'){
    title='Contas a pagar por situação';
    D.ap.filter(a=>R(a.dueDate||a.date)).forEach(a=>add(a.status==='paga'?'Paga':'Em aberto',a.amount));
  }else if(rep==='devol'){
    title='Devoluções por produto';
    D.returns.filter(r=>R(r.date)).forEach(r=>add(r.name,r.amount));
  }else if(rep==='mov'){
    title='Movimentações por tipo (unidades)';
    D.mv.filter(m=>R(m.date)&&(!rc||(P(m.pid)||{}).cat===rc)).forEach(m=>add(TM[m.type]||m.type,Math.abs(m.qty)));
  }else{
    title='Faturamento por mês';
    D.s.filter(s=>s.status==='ok'&&R(s.date)).forEach(s=>add(mk(s.date).split('-').reverse().join('/'),s.total));
  }
  let items=Object.entries(values).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
  if(items.length>7){const rest=items.slice(7).reduce((t,x)=>t+x[1],0);items=items.slice(0,7);items.push(['Outros',rest])}
  return{title,items};
}
function reportPie(){
  const {title,items}=reportChartData(),total=sum(items,x=>x[1]);
  if(!total)return`<section class="card report-chart"><h3>${title}</h3><p class="empty">Sem valores positivos para exibir com estes filtros.</p></section>`;
  const colors=['#635bff','#0e9f6e','#e5484d','#c77514','#1597bb','#b44ee5','#dc4c8b','#64748b'];
  let cursor=0;const segments=items.map(([,v],i)=>{const start=cursor;cursor+=v/total*100;return`${colors[i%colors.length]} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`}).join(',');
  const money=['desp','vendas','prej','lucro','mensal','ar','ap','devol'].includes(rep);
  return`<section class="card report-chart"><div><h3>${title}</h3><small class="mu">Participação relativa no conjunto filtrado</small><div class="pie" role="img" aria-label="${esc(title)}" style="background:conic-gradient(${segments})"><div class="pie-hole"><b>${items.length}</b><small>grupos</small></div></div></div><div class="pie-legend">${items.map(([name,value],i)=>`<div class="pie-item"><span class="swatch" style="background:${colors[i%colors.length]}"></span><span class="pie-name" title="${esc(name)}">${esc(name)}</span><b>${money?brl(value):value.toLocaleString('pt-BR')}</b><small>${(value/total*100).toFixed(1)}%</small></div>`).join('')}<div class="pie-total"><span>Total do gráfico</span><b>${money?brl(total):total.toLocaleString('pt-BR')}</b></div></div></section>`;
}
function vRel(){const [h,rows]=REP[rep][1](),cur=(x,col)=>{
  if(typeof x!=='number')return esc(x);
  const label=h[col].toLowerCase(),cls=label.includes('custo')||label.includes('despesa')||label.includes('preju')?'bad':label.includes('lucro')?(x<0?'bad':'ok'):label.includes('receita')||label.includes('total')?'ok':'';
  return`<span class="${cls}">${brl(x)}</span>`;
};
  return`<div class="top"><h2>Relatórios</h2><div class="tools"><select onchange="rep=this.value;render()">${Object.entries(REP).map(([v,r])=>`<option value="${v}" ${v===rep?'selected':''}>${r[0]}</option>`).join('')}</select><input type="date" value="${rf}" onchange="rf=this.value;render()"><input type="date" value="${rt}" onchange="rt=this.value;render()"><select onchange="rc=this.value;render()"><option value="">Todas categorias</option>${[...new Set([...cats(),...CATX])].map(c=>`<option ${c===rc?'selected':''}>${esc(c)}</option>`).join('')}</select><button class="btn pr" onclick="csv('${rep}',...REP[rep][1]())">⬇ CSV</button></div></div>
  <div class="report-hint">O gráfico e a tabela usam os mesmos filtros. A legenda mostra valor e percentual; o gráfico distribui valores positivos e a tabela preserva valores negativos. Use CSV para exportar os dados.</div>${reportPie()}
  <div class="card tw report-table"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td>${cur(c,i)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${h.length}" class="empty">Sem dados para os filtros</td></tr>`}</tbody></table></div><p style="color:var(--mu);font-size:12px">* Receita por produto antes de descontos gerais da venda.</p>`}

/* ---------- CLIENTES ---------- */
function vCli(){
  return`<div class="top"><h2>Clientes</h2><div class="tools"><input id="csearch" placeholder="Buscar cliente…" oninput="cRows()"><button class="btn pr" onclick="cliForm()">+ Novo cliente</button></div></div>
  <div class="card tw"><table><thead><tr><th>Cliente</th><th>Contato</th><th>Compras</th><th>Total comprado</th><th>Limite de crédito</th><th></th></tr></thead><tbody id="ctb"></tbody></table></div>`;
}
function cRows(){
  if(!$('#ctb'))return;
  const q=($('#csearch')?.value||'').toLowerCase();
  $('#ctb').innerHTML=(D.c||[]).filter(c=>(c.name+' '+c.phone+' '+c.doc).toLowerCase().includes(q)).map(c=>{
    const sales=(D.s||[]).filter(s=>s.status==='ok'&&s.cid===c.id);
    const total=sum(sales,s=>s.total);
    return`<tr><td><b>${esc(c.name)}</b><small>${esc(c.doc)}</small></td><td>${esc(c.phone)}<small>${esc(c.email)}</small></td><td>${sales.length}</td><td>${brl(total)}</td><td>${brl(c.limit||0)}</td><td><button class="btn sm" onclick="cliForm('${c.id}')">Editar</button></td></tr>`;
  }).join('')||'<tr><td colspan="6" class="empty">Nenhum cliente encontrado</td></tr>';
}
function cliForm(id){
  const c=id?(D.c||[]).find(x=>x.id===id):{name:'',doc:'',phone:'',email:'',addr:'',limit:0};
  modal(id?'Editar cliente':'Novo cliente',[['name','Nome *','text',c.name,'required'],['doc','CPF/CNPJ','text',c.doc,''],['phone','Telefone','text',c.phone,''],['email','E-mail','email',c.email,''],['addr','Endereço','text',c.addr,''],['limit','Limite de crédito (R$)','number',c.limit||0,'min="0" step="0.01"']],f=>{
    if(!f.name.trim())return bad('Informe o nome');
    if(id)Object.assign(c,{name:f.name.trim(),doc:f.doc.trim(),phone:f.phone.trim(),email:f.email.trim(),addr:f.addr.trim(),limit:num(f.limit)});
    else D.c.push({id:uid(),name:f.name.trim(),doc:f.doc.trim(),phone:f.phone.trim(),email:f.email.trim(),addr:f.addr.trim(),limit:num(f.limit)});
    addAudit(id?'Cliente editado':'Cliente criado',f.name.trim());save();render();toast('Cliente salvo ✓');
  });
}

/* ---------- FORNECEDORES E COMPRAS ---------- */
function vFor(){
  return`<div class="top"><h2>Fornecedores</h2><button class="btn pr" onclick="forForm()">+ Novo fornecedor</button></div>
  <div class="card tw"><table><thead><tr><th>Fornecedor</th><th>Contato</th><th>Compras</th><th>Total comprado</th><th></th></tr></thead><tbody>${(D.sp||[]).map(s=>{
    const ps=(D.pc||[]).filter(p=>p.sid===s.id);
    return`<tr><td><b>${esc(s.name)}</b><small>${esc(s.doc)}</small></td><td>${esc(s.phone)}<small>${esc(s.email)}</small></td><td>${ps.length}</td><td>${brl(sum(ps,p=>p.total))}</td><td><button class="btn sm" onclick="forForm('${s.id}')">Editar</button></td></tr>`;
  }).join('')||'<tr><td colspan="5" class="empty">Nenhum fornecedor cadastrado</td></tr>'}</tbody></table></div>`;
}
function forForm(id){
  const s=id?(D.sp||[]).find(x=>x.id===id):{name:'',doc:'',phone:'',email:'',addr:''};
  modal(id?'Editar fornecedor':'Novo fornecedor',[['name','Nome *','text',s.name,'required'],['doc','CNPJ/documento','text',s.doc,''],['phone','Telefone','text',s.phone,''],['email','E-mail','email',s.email,''],['addr','Endereço','text',s.addr,'']],f=>{
    if(!f.name.trim())return bad('Informe o nome');
    if(id)Object.assign(s,{name:f.name.trim(),doc:f.doc.trim(),phone:f.phone.trim(),email:f.email.trim(),addr:f.addr.trim()});
    else D.sp.push({id:uid(),name:f.name.trim(),doc:f.doc.trim(),phone:f.phone.trim(),email:f.email.trim(),addr:f.addr.trim()});
    addAudit(id?'Fornecedor editado':'Fornecedor criado',f.name.trim());save();render();toast('Fornecedor salvo ✓');
  });
}
function vComp(){
  return`<div class="top"><h2>Compras</h2><button class="btn pr" onclick="purForm()">+ Nova compra</button></div>
  <div class="card tw"><table><thead><tr><th>Data</th><th>Fornecedor</th><th>Produto</th><th>Qtd.</th><th>Total</th><th>Status</th></tr></thead><tbody>${byDate(D.pc||[]).map(p=>`<tr><td>${fdt(p.date)}</td><td>${esc((D.sp||[]).find(s=>s.id===p.sid)?.name||'—')}</td><td>${esc(P(p.pid)?.name||p.name)}</td><td>${p.qty}</td><td>${brl(p.total)}</td><td><span class="tag ${p.status==='pago'?'ok':'warn'}">${p.status==='pago'?'Pago':'A pagar'}</span></td></tr>`).join('')||'<tr><td colspan="6" class="empty">Nenhuma compra registrada</td></tr>'}</tbody></table></div>`;
}
function purForm(){
  if(!D.p.length)return toast('Cadastre um produto primeiro',1);
  modal('Nova compra',[['sid','Fornecedor','select','',(D.sp||[]).map(s=>[s.id,s.name])],['pid','Produto','select',D.p[0].id,D.p.map(p=>[p.id,p.name])],['qty','Quantidade','number',1,'required min="1" step="1"'],['costMode','Informar custo como','select','unit',[['unit','Custo unitário'],['total','Custo total da compra']]],['cost','Valor do custo (R$)','number','','required min="0" step="0.01"'],['status','Status','select','pago',[['pago','Pago'],['a_pagar','A pagar']]],['method','Forma de pagamento','select','PIX',PAY],['date','Data da compra','date',todayStr(),'required'],['dueDate','Vencimento (se a prazo)','date',todayStr(),'']],f=>{
    const q=parseInt(f.qty),entered=num(f.cost),p=P(f.pid);
    if(!p||q<1||!Number.isFinite(entered)||entered<0)return bad('Dados da compra inválidos');
    if(!f.sid)return bad('Selecione ou cadastre um fornecedor');
    const total=f.costMode==='total'?entered:num(q*entered),cost=f.costMode==='total'?num(total/q):entered;
    D.pc.push({id:uid(),sid:f.sid,pid:p.id,name:p.name,qty:q,cost,total,status:f.status,date:dayISO(f.date)});
    const oldQty=p.qty,oldCost=p.cost;
    mv(p,'entrada',q,'Compra',total,dayISO(f.date));p.cost=num((oldQty*oldCost+total)/(oldQty+q));
    const payable={id:uid(),desc:'Compra - '+p.name,cat:'Compras',amount:total,dueDate:dayISO(f.dueDate||f.date),status:f.status==='pago'?'paga':'aberta',method:f.status==='pago'?f.method:'',source:'compra',purchaseId:D.pc[D.pc.length-1].id};
    D.ap.push(payable);if(payable.status==='paga'&&f.method==='Dinheiro')cashMove(-total,payable.desc,dayISO(f.date));
    addAudit('Compra registrada',p.name+' - '+q+' unidades');addAudit('Custo médio atualizado',p.name+': '+brl(oldCost)+' → '+brl(p.cost));save();render();toast('Compra registrada ✓');
  });
}

/* ---------- CONFIGURAÇÕES / BACKUP ---------- */
function vTut(){
  const section=(title,body,button,label)=>`<section class="card"><h3>${title}</h3><p>${body}</p>${button?`<button class="btn" onclick="go('${button}')">Abrir ${label}</button>`:''}</section>`;
  return`<div class="top"><h2>Tutorial do MeuEstoque</h2></div>
  <div class="banner">Comece cadastrando produtos e fornecedores. Depois registre compras e vendas. Seus dados ficam salvos neste navegador; faça backups regularmente.</div>
  <div class="two">
    ${section('1. Dashboard','Escolha Hoje, Últimos 7 dias, Este mês ou Este ano para filtrar os indicadores. Verde indica resultado positivo, vermelho negativo e amarelo atenção. A meta e a comparação ajudam a acompanhar o desempenho.','dash','Dashboard')}
    ${section('2. Produtos','Clique em + Novo produto e informe nome, SKU, categoria, custo, preço de venda e estoque inicial. Exemplo: Café 500 g, custo R$ 12,00, venda R$ 19,90, estoque 20 e mínimo 5. A margem é calculada a partir do custo e do preço. Imprima uma etiqueta com SKU e preço; na venda, um leitor configurado como teclado pode digitar o SKU no campo de leitura.','prod','Produtos')}
    ${section('3. Estoque','Use Controle de estoque para registrar entradas, saídas ou ajustes. O ajuste pede a nova quantidade total. Exemplo: conte 18 unidades na prateleira e registre Ajuste = 18. Vendas e compras atualizam o estoque automaticamente.','est','Estoque')}
    ${section('4. Clientes','Cadastre nome e contatos em Clientes. Na tela de Vendas, selecione a pessoa antes de finalizar para associar a compra e incluí-la no recibo. Exemplo: selecione “Ana Souza” para consultar depois o número de compras e o total comprado. O limite de crédito é informativo e não bloqueia vendas.','cli','Clientes')}
    ${section('5. Vendas','Selecione um produto disponível, informe quantidade e preço, e adicione ao carrinho. Também pode escanear/digitar o SKU no campo Leitor de código. Escolha pagamento, cliente opcional e parcelas; aplique desconto e finalize. Exemplo: 2 camisetas de R$ 59,90 com R$ 10 de desconto = venda de R$ 109,80. Parcelas criam contas a receber mensais; confira em Financeiro > A receber e use Baixar quando receber.')}
    ${section('6. Compras e fornecedores','Cadastre o fornecedor primeiro. Em Compras, escolha fornecedor e produto, informe quantidade e custo unitário ou total. Exemplo: 10 canecas por custo total de R$ 250 equivalem a R$ 25 cada; o estoque aumenta e o custo médio é recalculado considerando o estoque atual. Marque A pagar e informe o vencimento para acompanhar em Financeiro > A pagar.')}
    ${section('7. Financeiro e despesas','Em Financeiro, use + Lançamento para registrar despesa ou receita, vencimento, conta e recorrência. Exemplo: aluguel de R$ 1.500 com vencimento dia 10; acompanhe em A pagar e registre a baixa ao pagar. A aba Caixa permite abertura com troco, sangrias/suprimentos e fechamento comparando valor contado com o esperado. O caixa registra dinheiro enquanto a sessão estiver aberta. Alertas de vencimento aparecem no Dashboard. A taxa de cartão é estimada conforme Configurações.','fin','Financeiro')}
    ${section('8. Prejuízos, devoluções e trocas','Registre perdas para atualizar o estoque. Para devolver uma venda, abra-a pelo histórico e escolha Registrar devolução; selecione produto, quantidade e motivo. Exemplo: devolver 1 de 3 camisetas repõe 1 unidade e reduz proporcionalmente a venda. Para uma troca, registre a devolução e faça uma nova venda do item substituto.','perd','Prejuízos')}
    ${section('9. Relatórios','Escolha o relatório, período e categoria: o gráfico de pizza e a tabela acompanham os mesmos filtros. A legenda mostra proporções; valores negativos continuam visíveis na tabela. Exemplo: “Despesas por categoria” mostra a fatia do aluguel no total; “Produtos mais vendidos” compara unidades. Use CSV para baixar os resultados.','rel','Relatórios')}
    ${section('10. Aparência, configurações e cópias','Em Configurações, personalize nome, texto ou imagem da logo, cor principal, tema claro/escuro/automático e densidade da interface. A imagem deve ter até 300 KB. Defina também meta mensal e taxa média do cartão. Exporte backup JSON antes de trocar de navegador ou apagar os dados; CSV pode ser aberto em planilhas.','cfg','Configurações')}
  </div>
  <section class="card" style="margin-top:14px"><h3>Importante sobre os dados e recursos</h3><p>Os dados ficam neste navegador; não há sincronização entre dispositivos nem login/permissões de funcionários. O caixa acompanha somente movimentos em dinheiro registrados enquanto está aberto; não substitui conciliação bancária. A etiqueta imprime SKU como texto, e o leitor deve enviar o SKU como teclado. Para instalar como PWA e ativar cache offline, abra o site em HTTPS ou localhost; abrir o arquivo diretamente não habilita service worker. Faça backup JSON regularmente. Totais e lucro são estimativas de gestão, não substituem controles bancários ou orientação contábil.</p></section>`;
}
function vCfg(){const c=D.cfg;return`<div class="top"><h2>Configurações</h2></div><div class="two"><section class="card"><h3>Personalizar aparência</h3><form onsubmit="saveCfg(event)">
  <label>Nome da loja<input name="name" required value="${esc(c.name)}"></label><label>Letra ou símbolo da logo<input name="logoText" maxlength="3" value="${esc(c.logoText||'M')}"></label><label>Imagem da logo<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onchange="uploadLogo(this)"></label>${c.logoData?'<button type="button" class="btn sm bad" onclick="removeLogo()">Remover imagem da logo</button>':''}
  <label>Cor principal<input name="accent" type="color" value="${/^#[0-9a-f]{6}$/i.test(c.accent||'')?c.accent:'#635bff'}"></label>
  <label>Tema<select name="theme">${[['auto','Automático'],['light','Claro'],['dark','Escuro']].map(([v,l])=>`<option value="${v}" ${c.theme===v?'selected':''}>${l}</option>`).join('')}</select></label><label>Densidade da interface<select name="compact"><option value="false" ${!c.compact?'selected':''}>Confortável</option><option value="true" ${c.compact?'selected':''}>Compacta</option></select></label>
  <label>Meta mensal de faturamento (R$)<input name="goal" type="number" min="0" step="0.01" value="${c.goal||0}"></label><label>Taxa média de cartão (%)<input name="cardFee" type="number" min="0" step="0.01" value="${c.cardFee||0}"></label><button class="btn pr wide">Salvar preferências</button></form></section>
  <section class="card"><h3>Dados, backup e auditoria</h3><div class="tools" style="flex-direction:column;align-items:stretch"><button class="btn" onclick="backup()">⬇ Exportar backup completo (JSON)</button><label class="btn" style="margin:0;text-align:center">⬆ Importar backup<input type="file" accept=".json,application/json" hidden onchange="restore(this)"></label><button class="btn" onclick="exportAll()">⬇ Exportar todos os dados (CSV)</button><label class="btn" style="margin:0;text-align:center">⬆ Importar produtos (CSV)<input type="file" accept=".csv,text/csv" hidden onchange="importProducts(this)"></label><button class="btn" onclick="seed()">Carregar dados de demonstração</button><button class="btn bad" onclick="clearAll()">Limpar todos os dados</button></div><h3 style="margin-top:16px">Últimas alterações</h3>${(D.audit||[]).slice(0,8).map(a=>`<div class="li"><span>${esc(a.action)}<small>${esc(a.detail)}</small></span><small>${fdt(a.date)}</small></div>`).join('')||'<p class="empty">Nenhuma alteração registrada</p>'}</section></div>`}
function saveCfg(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));Object.assign(D.cfg,f,{goal:num(f.goal),cardFee:num(f.cardFee),compact:f.compact==='true'});D.cfg.accent=/^#[0-9a-f]{6}$/i.test(f.accent)?f.accent:'#635bff';D.cfg.logoText=(f.logoText||'M').trim().slice(0,3)||'M';addAudit('Configurações alteradas',D.cfg.name);save();render();toast('Configurações salvas ✓')}
function uploadLogo(input){
  const file=input.files&&input.files[0];if(!file)return;
  if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>300*1024){input.value='';return toast('Use uma imagem PNG, JPG, WebP ou GIF de até 300 KB',1)}
  const reader=new FileReader();reader.onload=()=>{D.cfg.logoData=String(reader.result);addAudit('Logo atualizada','Imagem personalizada');save();applyBranding();toast('Logo atualizada ✓')};reader.onerror=()=>toast('Não foi possível ler a imagem',1);reader.readAsDataURL(file);
}
function removeLogo(){D.cfg.logoData='';save();applyBranding();toast('Imagem removida')}
function applyBranding(){
  const root=document.documentElement,accent=/^#[0-9a-f]{6}$/i.test(D.cfg.accent||'')?D.cfg.accent:'#635bff';
  const rgb=accent.slice(1).match(/.{2}/g).map(x=>parseInt(x,16)),blend=rgb.map(x=>Math.round(x*.68+255*.32)),accent2='#'+blend.map(x=>x.toString(16).padStart(2,'0')).join('');
  root.style.setProperty('--pr',accent);root.style.setProperty('--prb',`rgba(${rgb.join(',')},.14)`);root.style.setProperty('--grad',`linear-gradient(135deg,${accent},${accent2})`);
  root.dataset.compact=D.cfg.compact?'true':'false';
  const mark=$('#brandMark');if(mark)mark.innerHTML=D.cfg.logoData?`<img alt="" src="${esc(D.cfg.logoData)}">`:esc(D.cfg.logoText||'M');
}
function backup(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'meuestoque',version:2,exportedAt:iso(),data:D},null,1)],{type:'application/json'}));a.download='backup-meuestoque-'+todayStr()+'.json';a.click();D.cfg.lastBackup=iso();addAudit('Backup exportado','Arquivo JSON');save();toast('Backup exportado')}
function exportAll(){csv('dados-meuestoque',['Tipo','Data','Nome','Categoria','Quantidade','Valor','Detalhes'],[
  ...D.p.map(p=>['Produto','',p.name,p.cat,p.qty,p.price,p.sku]),
  ...D.s.map(s=>['Venda',s.date,'Venda #'+s.n,s.pay,sum(s.items,i=>i.qty),s.total,s.status]),
  ...D.ex.map(e=>['Financeiro',e.date,e.desc,e.cat,'',e.val,e.type]),
  ...D.pc.map(p=>['Compra',p.date,p.name,p.status,p.qty,p.total,p.status]),
  ...D.ar.map(a=>['A receber',a.dueDate,a.desc||'Venda #'+a.n,'',a.part||'',a.amount,a.status]),
  ...D.ap.map(a=>['A pagar',a.dueDate,a.desc,a.cat||'', '',a.amount,a.status]),
  ...D.returns.map(r=>['Devolução',r.date,r.name,'',r.qty,r.amount,r.reason]),
  ...D.cash.flatMap(s=>[['Abertura de caixa',s.openedAt,'Saldo inicial','', '',s.opening,'Sessão '+s.id],...s.moves.map(m=>['Movimento de caixa',m.date,m.reason,'','',m.amount,'Sessão '+s.id]),...(s.closedAt?[['Fechamento de caixa',s.closedAt,'Diferença de caixa','','',s.difference,'Contado '+s.closing]]:[])])
]);}
function importProducts(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();
 r.onload=()=>{try{const rows=r.result.replace(/^\ufeff/,'').split(/\r?\n/).filter(Boolean).map(line=>line.match(/("([^"]|"")*"|[^;,]+)/g)||[]).map(a=>a.map(v=>v.replace(/^"|"$/g,'').replace(/""/g,'"').trim()));
   const header=rows.shift().map(v=>v.toLowerCase());const idx=n=>header.indexOf(n);let added=0;
   rows.forEach(a=>{const name=a[idx('nome')??idx('name')];if(!name)return;const sku=(a[idx('sku')]||uid()).toUpperCase();if(D.p.some(p=>p.sku===sku))return;
     const cost=num(a[idx('custo')]||0),price=num(a[idx('preco')]||a[idx('preço')]||0),qty=parseInt(a[idx('quantidade')]||a[idx('estoque')]||0)||0,min=parseInt(a[idx('minimo')]||a[idx('mínimo')]||0)||0;
     const p={id:uid(),date:iso(),name,sku,cat:a[idx('categoria')]||'Sem categoria',desc:'',cost,price,qty:0,min,sup:a[idx('fornecedor')]||''};D.p.push(p);if(qty)mv(p,'entrada',qty,'Importação CSV',qty*cost);added++;
   });if(!added)return toast('Nenhum produto novo foi importado',1);addAudit('Produtos importados',''+added+' produtos');save();render();toast(added+' produtos importados ✓')}catch(e){toast('CSV inválido',1)}};
 r.readAsText(f,'UTF-8');inp.value=''}
function restore(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const j=JSON.parse(r.result),o=j&&j.app==='meuestoque'?j.data:j;if(!valid(o))throw 0;cfm(`Restaurar backup com ${o.p.length} produtos e ${o.s.length} vendas? Os dados atuais serão substituídos.`,()=>{D=norm(o);cart=[];save();render();toast('Backup restaurado ✓')})}catch(e){toast('Arquivo inválido ou corrompido: nada foi alterado',1)}};
  r.onerror=()=>toast('Não foi possível ler o arquivo',1);r.readAsText(f);inp.value=''}
function clearAll(silent){const go=()=>{D=DEF();cart=[];save();render();toast('Dados apagados')};silent?go():cfm('Apagar TODOS os dados da loja? Faça um backup antes. Isso não pode ser desfeito.',go)}

/* ---------- Dados de demonstração ---------- */
function seed(){
  const run=()=>{D=DEF();D.demo=true;D.cfg.name='Loja Demonstração';D.cfg.goal=5000;D.cfg.cardFee=3;
  const mk=(name,sku,cat,cost,price,q,min,sup)=>{const p={id:uid(),name,sku,cat,desc:'',cost,price,qty:0,min,sup,date:iso()};D.p.push(p);mv(p,'entrada',q,'Estoque inicial',q*cost,new Date(Date.now()-45*864e5).toISOString())};
  mk('Camiseta Básica','CAM001','Roupas',30,59.9,60,5,'Têxtil Brasil');mk('Calça Jeans','CAL002','Roupas',55,129.9,30,5,'Jeans & Cia');mk('Tênis Casual','TEN003','Calçados',90,219.9,15,4,'Passo Firme');mk('Boné','BON004','Acessórios',12,34.9,30,6,'Têxtil Brasil');mk('Meia (par)','MEI005','Acessórios',3.5,12.9,12,10,'Têxtil Brasil');
  D.c=[{id:uid(),name:'Cliente Exemplo',doc:'',phone:'(11) 99999-0000',email:'cliente@exemplo.com',addr:'',limit:500},{id:uid(),name:'Maria Silva',doc:'',phone:'(11) 98888-1111',email:'',addr:'',limit:300}];
  D.sp=[{id:uid(),name:'Têxtil Brasil',doc:'',phone:'',email:'',addr:''},{id:uid(),name:'Jeans & Cia',doc:'',phone:'',email:'',addr:''}];
  for(let i=0;i<14;i++){const p=D.p[i%4],q=1+i%3,d=new Date();d.setDate(d.getDate()-i*3%40);d.setHours(9+i%8,0);
    sell([{pid:p.id,name:p.name,sku:p.sku,cat:p.cat,qty:q,price:p.price,cost:p.cost}],i%4?0:5,PAY[i%4],d.toISOString())}
  [['Aluguel','Aluguel',1200],['Conta de energia','Energia',250],['Internet','Internet',110],['Embalagens','Embalagens',80]].forEach(([desc,cat,val],i)=>{const d=new Date();d.setDate(d.getDate()-i*6);D.ex.push({id:uid(),type:'despesa',desc,cat,val,date:d.toISOString()})});
  lose(D.p[3],'Produto danificado',1,12,'Danificado durante armazenamento','');
  save();render();toast('Dados de demonstração carregados')};
  D.p.length?cfm('Substituir os dados atuais pela demonstração?',run):run()}

/* ---------- Renderização principal ---------- */
function syncRecurring(){
  D.rec=D.rec||[];
  const month=todayStr().slice(0,7);
  let changed=false;
  D.rec.filter(r=>r.active).forEach(r=>{
    if(r.lastMonth===month)return;
    const d=new Date();d.setDate(Math.min(r.day||1,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));d.setHours(12,0,0,0);
    const expId=uid();D.ex.push({id:expId,type:'despesa',desc:r.desc,cat:r.cat,val:r.val,date:d.toISOString(),account:r.account,recurringId:r.id});
    if(r.paymentStatus==='a_pagar')D.ap.push({id:uid(),sourceId:expId,desc:r.desc,cat:r.cat,amount:r.val,dueDate:d.toISOString(),status:'aberta',method:'',source:'recorrencia'});
    else if(r.account==='Caixa')cashMove(-r.val,r.desc,d.toISOString());
    r.lastMonth=month;changed=true;
  });
  if(changed)save();
}
function render(){
  syncRecurring();
  document.documentElement.dataset.theme=D.cfg.theme==='auto'?'':D.cfg.theme;applyBranding();
  $('#sname').textContent=D.cfg.name||'MeuEstoque';document.title=(D.cfg.name||'MeuEstoque')+' · Gestão de Loja';
  $('#nav').innerHTML=TABS.map(([k,i,n])=>`<button class="${k===tab?'on':''}" ${k===tab?'aria-current="page"':''} onclick="go('${k}')">${i} ${n}</button>`).join('');
  $('#app').innerHTML={dash:vDash,prod:vProd,cli:vCli,est:vEst,vend:vVend,fin:vFin,for:vFor,comp:vComp,perd:vPerd,rel:vRel,tut:vTut,cfg:vCfg}[tab]();
  if(tab==='prod')pRows();if(tab==='cli')cRows();if(tab==='vend')hRows();
  if(tab!==lastTab){lastTab=tab;Object.keys(KV).forEach(x=>x.startsWith(tab+'|')&&delete KV[x]);const m=$('#app');m.classList.add('anim');setTimeout(()=>m.classList.remove('anim'),900)}
  countUp();
}
/* ---------- Extras: estado, reposição, histórico, animações ---------- */
let ps='',vq='',vp='',vs='',vo='',vlim=30,selP='',selC='',selInst=1,payS='Dinheiro',flash=-1,repAll=false,lastTab='';const KV={};
const bad=m=>{toast(m,1);return false};
const mk=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};
const goProd=v=>{ps=v;pq='';pc='';go('prod')};
const need=p=>Math.max(p.min*2-p.qty,1);
function repCard(){
  const L=D.p.filter(p=>p.qty<=p.min).sort((a,b)=>a.qty/(a.min||1)-b.qty/(b.min||1)||a.name.localeCompare(b.name)),V=repAll?L:L.slice(0,6);
  if(!L.length)return'<div class="card rep" style="margin-bottom:14px">✅ Estoque em dia: nenhum produto abaixo do mínimo.</div>';
  return`<section class="card rep"><div class="top"><h3 style="margin:0">🔔 Repor estoque <span class="tag bad">${L.length}</span></h3><div class="tools"><small class="mu">Sugestão: repor até 2× o mínimo · custo estimado <b>${brl(sum(L,p=>need(p)*p.cost))}</b></small>${L.length>6?`<button class="btn sm" onclick="repAll=!repAll;render()">${repAll?'Ver menos':'Ver todos'}</button>`:''}</div></div>
  <div class="tw"><table><thead><tr><th>Produto</th><th>Nível</th><th>Comprar</th><th>Custo est.</th><th></th></tr></thead><tbody>${V.map(p=>{const t=status(p);return`<tr><td><b>${esc(p.name)}</b><small>${esc(p.sup||p.cat)}</small></td><td><div class="meter ${t[1]}"><i style="width:${Math.min(100,p.qty/Math.max(p.min*2,1)*100)}%"></i></div><small><span class="tag ${t[1]}">${t[0]}</span> ${p.qty} / mín. ${p.min}</small></td><td><b>${need(p)} un.</b></td><td>${brl(need(p)*p.cost)}</td><td><button class="btn sm pr" onclick="moveForm('${p.id}','entrada',${need(p)},'Reposição de estoque')">Repor</button></td></tr>`}).join('')}</tbody></table></div></section>`}
const hF=()=>{const t=vq.trim().toLowerCase().replace('#','');return byDate(D.s).filter(s=>(!sf||new Date(s.date)>=new Date(sf+'T00:00:00'))&&(!st||new Date(s.date)<=new Date(st+'T23:59:59'))&&(!vp||s.pay===vp)&&(!vs||s.status===vs)&&(!t||String(s.n)===t||s.items.some(i=>i.name.toLowerCase().includes(t)))).sort((a,b)=>vo==='v'?b.total-a.total:vo==='l'?(b.total-b.cost)-(a.total-a.cost):0)};
function hRows(){const L=hF(),A=L.filter(s=>s.status==='ok'),rev=sum(A,s=>s.total),pf=sum(A,s=>s.total-s.cost);
  $('#hsum').innerHTML=k('🛒','Vendas',[A.length,'int'],'',(L.length-A.length)+' canceladas/devolvidas')+k('💰','Faturamento',[rev,'brl'])+k('📈','Lucro bruto',[pf,'brl'],pf>=0?'ok':'bad')+k('🧾','Ticket médio',[A.length?rev/A.length:0,'brl']);
  $('#hb').innerHTML=L.slice(0,vlim).map(s=>{const u=sum(s.items,i=>i.qty),pr=s.total-s.cost,c=s.status!=='ok',label=s.status==='devolvida'?'Devolvida':'Cancelada',itemName=s.items.length?s.items[0].name:label;
    return`<tr class="clk${c?' off':''}" onclick="saleDet('${s.id}')"><td><b>#${s.n}</b><small>${fdt(s.date)}</small></td><td title="${esc(s.items.map(i=>i.qty+'x '+i.name).join(', '))}">${esc(itemName)}${s.items.length>1?` <span class="tag">+${s.items.length-1}</span>`:''}<small>${u} un.</small></td><td><span class="tag">${esc(s.pay)}</span>${s.disc?`<small>desc. ${brl(s.disc)}</small>`:''}</td><td><b>${brl(s.total)}</b></td><td class="${c?'':pr<0?'bad':'ok'}">${c?`<span class="tag ${s.status==='devolvida'?'warn':'bad'}">${label}</span>`:brl(pr)}</td><td>${c?'':`<button class="btn sm bad" onclick="event.stopPropagation();cancelS('${s.id}')">Cancelar</button>`}</td></tr>`}).join('')||'<tr><td colspan="6" class="empty">Nenhuma venda encontrada</td></tr>';
  $('#hmore').innerHTML=L.length>vlim?`<button class="btn" onclick="vlim+=30;hRows()">Mostrar mais (${L.length-vlim})</button>`:'';countUp()}
const hCsv=()=>csv('historico-vendas',['Nº','Data','Itens','Pagamento','Desconto','Total','Custo','Lucro bruto','Status'],hF().map(s=>[String(s.n),fdt(s.date),s.items.map(i=>i.qty+'x '+i.name).join(', '),s.pay,s.disc,s.total,s.cost,s.total-s.cost,s.status]));
const rmCart=n=>{const e=$('#ci'+n);if(e)e.classList.add('out');setTimeout(()=>{cart.splice(n,1);render()},180)};
function countUp(){const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-v]').forEach(el=>{const key=tab+'|'+el.dataset.k,to=+el.dataset.v,from=KV[key]??0,fmt=el.dataset.f==='brl'?brl:el.dataset.f==='pct'?v=>v.toFixed(1)+'%':v=>String(Math.round(v));KV[key]=to;
    if(rm||from===to)return;const t0=performance.now(),step=t=>{const p=Math.min(1,(t-t0)/650);el.textContent=fmt(from+(to-from)*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(step)};el.textContent=fmt(from);requestAnimationFrame(step)})}
document.addEventListener('pointerdown',e=>{const b=e.target.closest('.btn,nav button');if(!b)return;const r=b.getBoundingClientRect(),x=document.createElement('span');x.className='rip';x.style.cssText=`left:${e.clientX-r.left}px;top:${e.clientY-r.top}px`;b.appendChild(x);setTimeout(()=>x.remove(),550)});
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue)try{const o=JSON.parse(e.newValue);if(valid(o)){D=norm(o);render();toast('Dados atualizados em outra aba')}}catch(_){}});

if(!D){D=DEF();seed()}else render();
