import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');
const js=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).join('\n');
new vm.Script(js);
function section(a,b){const start=js.indexOf(a);assert.ok(start>=0,a);const end=js.indexOf(b,start);assert.ok(end>start,b);return js.slice(start,end);}
const results=[];
const dateNodes={prodData:{value:'2026-12-02'},prodD1:{value:'2026-12-01'},prodD2:{value:'2026-12-02'}};
const ctx=vm.createContext({document:{getElementById:id=>dateNodes[id]},tlHojeStr:()=> '2026-12-02',fmtPrazo:s=>s,Date});
vm.runInContext("var prodPeriodo='periodo';"+section('function prodDataStr(){','function pecasRegistros(){'),ctx);
assert.equal(vm.runInContext('prodRange().nDias',ctx),2);
dateNodes.prodD1.value='2026-12-02';assert.equal(vm.runInContext('prodRange().nDias',ctx),1);
dateNodes.prodD2.value='2026-12-01';assert.equal(vm.runInContext('prodRange().nDias',ctx),2);
results.push('Período inclusivo: 1 dia, 2 dias e datas invertidas');
let count=0,finish;const wait=new Promise(r=>finish=r);
const fields={};for(const k of ['cliente','cpf','endereco','telefone','numero','material','qtd','refmolde','grade','obs','quantidade','cores','largura','prazo'])fields[k]={value:k==='cliente'?'Cliente fictício':''};fields.dataset={};
const button={disabled:false};const submitCtx=vm.createContext({busyActions:new Set(),document:{getElementById:()=>button},currentUser:{token:'token-ficticio'},selectedClienteId:'id-ficticio',rpc:async()=>{count++;await wait;return {ok:false,msg:'Teste sem escrita'};},alert:()=>{},relogar:()=>{}});
const submitCode=section("document.getElementById('formPedido').addEventListener('submit',async e=>{",'/* ---------- aparência / tema ---------- */').replace("document.getElementById('formPedido').addEventListener('submit',async e=>{",'var submit=async e=>{').trim().replace(/\);$/,';');
submitCtx.criarPedidoSeguro=submitCtx.rpc;vm.runInContext(submitCode,submitCtx);submitCtx.event={preventDefault(){},target:fields};const first=vm.runInContext('submit(event)',submitCtx);await vm.runInContext('submit(event)',submitCtx);assert.equal(count,1);finish();await first;assert.equal(button.disabled,false);assert.equal(submitCtx.busyActions.size,0);
results.push('Dois envios simultâneos produzem uma chamada; trava liberada no erro');
let scanCalls=[];const scanNodes={scanMsg:{},bipData:{value:'2026-12-01',dataset:{manual:'true'}},notaPecas:{value:'100',focus(){}},notaValor:{value:'75.50'}};
const scanCtx=vm.createContext({busyActions:new Set(),document:{getElementById:id=>scanNodes[id]},activeBipStation:'nota',activeBipOperador:'Operador fictício',currentUser:{token:'token-ficticio'},tlHojeStr:()=> '2026-12-02',loadAll:async()=>{},rpc:async(name,args)=>{scanCalls.push({name,args});return {ok:true,msg:'OK'};}});
vm.runInContext(section('handleScan = async function(code){','/* ---------- dashboard ---------- */'),scanCtx);await vm.runInContext("handleScan('CORTE-TESTE')",scanCtx);
assert.equal(scanCalls.length,1);assert.equal(scanCalls[0].name,'bipar_com_data_v9');assert.equal(scanCalls[0].args.p_data,'2026-12-01');assert.equal(scanCalls[0].args.p_pecas,100);assert.equal(scanCalls[0].args.p_valor,75.5);assert.equal(scanNodes.bipData.value,'2026-12-02');
scanNodes.notaPecas.value='1.5';scanNodes.notaValor.value='50';await vm.runInContext("handleScan('CORTE-TESTE')",scanCtx);assert.equal(scanCalls.length,1);
results.push('Nota envia data/peças/valor numa chamada; rejeita peças fracionadas e volta a hoje');
let calls=0;const clientCtx=vm.createContext({rpc:async(name,args)=>{calls++;return calls===1?{ok:false,code:'PGRST202'}:{ok:true,args};}});vm.runInContext(section('async function editarClienteSeguro(args){','/* ---------- AUTH'),clientCtx);
const result=await vm.runInContext("editarClienteSeguro({p_cpf:'documento-ficticio'})",clientCtx);assert.equal(result.ok,true);assert.equal(result.args.p_cpf_cnpj,'documento-ficticio');assert.equal(calls,2);
results.push('Compatibilidade de assinatura do cadastro após erro PGRST202 (sem execução anterior)');

// Renderização mantém os calendários e só substitui o resultado.
const nodes={};let builds=0;
const node=()=>({value:'',style:{},parentElement:{style:{}},classList:{toggle(){}},addEventListener(){},insertAdjacentHTML(){},innerHTML:''});
const buttons=['dia','semana','periodo','geral'].map(p=>({...node(),dataset:{prod:p}}));
const view={querySelectorAll:()=>buttons,set innerHTML(value){builds++;for(const id of ['prodData','prodD1','prodD2','prodRangeWrap','prodResultados'])nodes[id]=node();}};nodes['v-producao']=view;
const prodCtx=vm.createContext({document:{getElementById:id=>nodes[id]},prodPeriodo:'periodo',prodVerParados:false,tlHojeStr:()=> '2026-12-02',tlHojeStr2:()=> '2026-11-26',NUM:String,BRL:v=>'R$ '+v,esc:String,prodRange:()=>({f0:0,t0:Infinity,nDias:2,label:'Teste'}),pecasRegistros:()=>[{pecas:100,ts:10,cid:'c1',cliente:'Fictício'}],PEDIDOS:[{id:'p1',nota:true,valor:80}],EVENTOS:[],tsEtapa:()=>10,renderProdChurn(){}});
vm.runInContext(section('renderProducao = function(){',"document.addEventListener('keydown',e=>{ if(e.key==='Escape') fecharFicha(); });"),prodCtx);
vm.runInContext('renderProducao()',prodCtx);const calendar=nodes.prodD1;calendar.value='2026-11-01';vm.runInContext('renderProducao()',prodCtx);assert.equal(nodes.prodD1,calendar);assert.equal(calendar.value,'2026-11-01');assert.equal(builds,1);assert.ok(nodes.prodResultados.innerHTML.includes('R$ 80'));
results.push('Atualização conserva elemento e data do calendário; soma faturamento registrado');


// Resposta de sucesso incompleta nunca libera reenvio silencioso.
let incompleteCalls=0;const incompleteFields={...fields,dataset:{}};
const incompleteCtx=vm.createContext({busyActions:new Set(),document:{getElementById:()=>({disabled:false})},currentUser:{token:'ficticio'},selectedClienteId:'ficticio',rpc:async()=>{incompleteCalls++;return {ok:true};},alert(){},relogar(){}});
incompleteCtx.criarPedidoSeguro=incompleteCtx.rpc;vm.runInContext(submitCode,incompleteCtx);incompleteCtx.event={preventDefault(){},target:incompleteFields};await vm.runInContext('submit(event)',incompleteCtx);await vm.runInContext('submit(event)',incompleteCtx);assert.equal(incompleteCalls,1);assert.equal(incompleteFields.dataset.resultadoIncerto,'true');
results.push('Sucesso sem ID bloqueia reenvio e preserva o formulário');
// Falha na função nova de Nota não dispara nenhuma das escritas antigas.
scanNodes.notaPecas.value='100';scanNodes.notaValor.value='50';scanNodes.bipData.value='2026-12-01';scanNodes.bipData.dataset.manual='true';scanCalls=[];scanCtx.rpc=async(name,args)=>{scanCalls.push({name,args});return {ok:false,code:'PGRST202'};};await vm.runInContext("handleScan('CORTE-TESTE')",scanCtx);assert.equal(scanCalls.length,1);assert.equal(scanNodes.notaPecas.value,'100');assert.equal(scanNodes.notaValor.value,'50');assert.ok(scanNodes.scanMsg.textContent.includes('ainda não instalada'));
results.push('RPC ausente conserva peças/valor e não executa gravações antigas');
scanCalls=[];scanNodes.bipData.value='2026-12-03';await vm.runInContext("handleScan('CORTE-TESTE')",scanCtx);assert.equal(scanCalls.length,0);
results.push('Data futura rejeitada antes de qualquer chamada ao banco');
// Erro real de edição não executa tentativa com assinatura alternativa.
let failedClientCalls=0;clientCtx.rpc=async()=>{failedClientCalls++;return {ok:false,code:'42501',msg:'Não autorizado'};};const denied=await vm.runInContext("editarClienteSeguro({p_cpf:'ficticio'})",clientCtx);assert.equal(denied.ok,false);assert.equal(failedClientCalls,1);
results.push('Erro de autorização não causa segunda tentativa de edição');


const {webcrypto}=await import('node:crypto');const cache=new Map();const sent=[];
const requestCtx=vm.createContext({crypto:webcrypto,TextEncoder,currentUser:{id:'usuario-ficticio'},localStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v)},rpc:async(name,args)=>{sent.push({name,args});return {ok:true};}});
vm.runInContext(section('async function criarPedidoSeguro(args){','/* ---------- AUTH'),requestCtx);
requestCtx.args={p_token:'ficticio',p_cliente_id:'cliente-ficticio',p_numero:'1'};await vm.runInContext('criarPedidoSeguro(args)',requestCtx);await vm.runInContext('criarPedidoSeguro(args)',requestCtx);assert.equal(sent[0].args.p_request_id,sent[1].args.p_request_id);assert.equal(sent[0].name,'criar_pedido_seguro_v9');requestCtx.args.p_numero='2';await vm.runInContext('criarPedidoSeguro(args)',requestCtx);assert.notEqual(sent[1].args.p_request_id,sent[2].args.p_request_id);assert.ok(!JSON.stringify([...cache.values()]).includes('cliente-ficticio'));
results.push('Reenvio reutiliza chave persistente; novo pedido recebe outra; dados não ficam no cache da chave');

await fs.writeFile(new URL('./validacao-v9.json',import.meta.url),JSON.stringify({data:'2026-12-02',ambiente:'isolado, respostas simuladas, sem rede e sem banco',resultados:results},null,2));
export default results;
