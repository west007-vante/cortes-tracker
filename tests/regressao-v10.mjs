import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import previous from './regressao-v9.mjs';
const html=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');
function section(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j);}
const events=[{id:'e1',pedido_id:'p1',stage:'nota',ts:'2026-12-04T13:00:00Z',data_bipagem:'2026-12-02'}];
const orders=[{id:'p1',nota:true,pecas:100,valor:80,cliente:'Fictício',cliente_id:'c1',created_at:'2026-12-01T13:00:00Z'}];
const ctx=vm.createContext({EVENTOS:events,PEDIDOS:orders,Date,tsEtapa:()=>new Date(events[0].ts).getTime(),fatRange:()=>({ini:new Date('2026-12-02T00:00:00'),fim:new Date('2026-12-02T23:59:59.999')})});
vm.runInContext(section('function dataNotaTs(p){',"document.addEventListener('keydown',e=>{ if(e.key==='Escape') fecharFicha(); });"),ctx);
vm.runInContext(section('function pecasRegistros(){','function renderProducao(){'),ctx);
vm.runInContext(section('function faturados(){','function renderFaturamento(){'),ctx);
assert.equal(vm.runInContext('new Date(pecasRegistros()[0].ts).getDate()',ctx),2);
assert.equal(vm.runInContext('faturados().length',ctx),1);
assert.equal(vm.runInContext('faturados()[0].valor',ctx),80);
ctx.fatRange=()=>({ini:new Date('2026-12-04T00:00:00'),fim:new Date('2026-12-04T23:59:59.999')});
assert.equal(vm.runInContext('faturados().length',ctx),0);
assert.equal(events[0].ts,'2026-12-04T13:00:00Z');
events[0].data_bipagem=null;
assert.equal(vm.runInContext('dataNotaTs(PEDIDOS[0])',ctx),new Date(events[0].ts).getTime());
const scanNodes={scanMsg:{},bipData:{value:'2026-12-02',dataset:{manual:'false',defaultDate:'2026-12-04'}},notaPecas:{value:'100',focus(){}},notaValor:{value:'80'}};
const calls=[];
const scanCtx=vm.createContext({busyActions:new Set(),document:{getElementById:id=>scanNodes[id]},activeBipStation:'nota',activeBipOperador:'Fictício',currentUser:{token:'ficticio'},tlHojeStr:()=> '2026-12-04',loadAll:async()=>{},rpc:async(name,args)=>{calls.push(args);return {ok:false,msg:'Sem escrita'};}});
vm.runInContext(section('handleScan = async function(code){','/* ---------- dashboard ---------- */'),scanCtx);
await vm.runInContext("handleScan('FICTICIO')",scanCtx);
assert.equal(calls[0].p_data,'2026-12-02','Seleção explícita não pode ser substituída mesmo antes do change');
delete scanNodes.bipData;
for(const stage of ['risco','enfesto','corte']){scanCtx.activeBipStation=stage;await vm.runInContext("handleScan('FICTICIO')",scanCtx);assert.equal(calls.at(-1).p_data,'2026-12-04');assert.equal(calls.at(-1).p_pecas,null);}
const renderCode=section('const _renderBipOriginal = renderBip;','handleScan = async function(code){');
const uiNodes={};
function field(){return {value:'',dataset:{},children:[],addEventListener(){},appendChild(x){this.children.push(x);},focus(){}};}
const uiCtx=vm.createContext({document:{getElementById:id=>uiNodes[id],createElement:()=>field()},activeBipStation:'risco',tlHojeStr:()=> '2026-12-04',setTimeout(){},viewActive:()=>true,renderBip(){for(const key of Object.keys(uiNodes))delete uiNodes[key];uiNodes.scanInput=field();uiNodes.scanInput.before=label=>{for(const input of label.children)uiNodes[input.id]=input;};if(uiCtx.activeBipStation==='nota'){uiNodes.notaPecas=field();uiNodes.notaPecas.parentElement={};uiNodes.notaValor=field();}}});
vm.runInContext(renderCode,uiCtx);
for(const stage of ['risco','enfesto','corte','nota']){uiCtx.activeBipStation=stage;vm.runInContext('renderBip()',uiCtx);assert.equal(!!uiNodes.bipData,stage==='nota');}
const results=[...previous,'Peças e faturamento atribuídos ao dia 2 quando registrados no dia 4','Dia do registro não inclui Nota retroativa; timestamp original preservado','Eventos antigos sem data continuam usando timestamp','Data explícita não é sobrescrita antes do evento change','Risco, Enfesto e Corte usam hoje sem calendário','Calendário renderizado somente na Nota'];
await fs.writeFile(new URL('./VALIDACAO-V10.json',import.meta.url),JSON.stringify({data:'2026-12-04',resultados:results},null,2));
console.log(`${results.length} cenários aprovados`);
