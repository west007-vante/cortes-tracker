
create schema if not exists cortes_internal;
revoke all on schema cortes_internal from public,anon,authenticated;
create table if not exists cortes_internal.pedido_requests(request_id uuid primary key,user_id uuid not null,payload_hash text not null,pedido_id uuid not null references public.pedidos(id),created_at timestamptz not null default now());
alter table cortes_internal.pedido_requests enable row level security;
revoke all on cortes_internal.pedido_requests from public,anon,authenticated;
alter table public.eventos add column if not exists data_bipagem date;

create or replace function public.criar_pedido_seguro_v9(p_token text,p_request_id uuid,p_campos jsonb)
returns json language plpgsql security definer set search_path=public,pg_temp as $$
declare u public.usuarios; c public.clientes; novo public.pedidos; req cortes_internal.pedido_requests; norm jsonb; h text; d date;
begin
select * into u from public._user(p_token);
if u.id is null or u.papel is null or u.papel not in ('gerente','risco') then return json_build_object('ok',false,'msg','Não autorizado');end if;
if p_request_id is null or p_campos is null then return json_build_object('ok',false,'msg','Solicitação inválida');end if;
select * into c from public.clientes where id=(p_campos->>'cliente_id')::uuid;
if c.id is null or c.arquivado then return json_build_object('ok',false,'msg','Escolha um cliente ativo cadastrado');end if;
d:=nullif(p_campos->>'prazo','')::date;
norm:=jsonb_build_object('cliente_id',c.id,'cliente',c.nome,'numero',nullif(btrim(p_campos->>'numero'),''),'material',nullif(btrim(p_campos->>'material'),''),'qtd_material',nullif(btrim(p_campos->>'qtd_material'),''),'ref_molde',nullif(btrim(p_campos->>'ref_molde'),''),'grade',nullif(btrim(p_campos->>'grade'),''),'obs',nullif(btrim(p_campos->>'obs'),''),'quantidade',nullif(btrim(p_campos->>'quantidade'),''),'cores',nullif(btrim(p_campos->>'cores'),''),'largura_bobina',nullif(btrim(p_campos->>'largura_bobina'),''),'prazo',d);
h:=md5(norm::text);
perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
select * into req from cortes_internal.pedido_requests where request_id=p_request_id;
if found then
 if req.user_id<>u.id or req.payload_hash<>h then return json_build_object('ok',false,'msg','Solicitação já usada com outros dados. Confira o painel.');end if;
 select * into novo from public.pedidos where id=req.pedido_id;
 if novo.id is null then return json_build_object('ok',false,'msg','Pedido da solicitação não está mais disponível. Confira o administrador.');end if;
 return json_build_object('ok',true,'repetido',true,'pedido',row_to_json(novo));
end if;
perform pg_advisory_xact_lock(hashtextextended(h,1));
if exists(select 1 from public.pedidos p where p.created_at>now()-interval '2 minutes' and to_jsonb(p) @> norm) then
 return json_build_object('ok',false,'msg','Um pedido idêntico acabou de ser criado. Confira o painel antes de lançar novamente.');
end if;
insert into public.pedidos(cliente,cliente_id,numero,ref,material,qtd_material,ref_molde,grade,obs,quantidade,cores,largura_bobina,prazo)
values(c.nome,c.id,norm->>'numero',norm->>'ref_molde',norm->>'material',norm->>'qtd_material',norm->>'ref_molde',norm->>'grade',norm->>'obs',norm->>'quantidade',norm->>'cores',norm->>'largura_bobina',d) returning * into novo;
insert into cortes_internal.pedido_requests(request_id,user_id,payload_hash,pedido_id) values(p_request_id,u.id,h,novo.id);
return json_build_object('ok',true,'pedido',row_to_json(novo));
end;$$;
revoke all on function public.criar_pedido_seguro_v9(text,uuid,jsonb) from public;
grant execute on function public.criar_pedido_seguro_v9(text,uuid,jsonb) to anon,authenticated;

create or replace function public.bipar_com_data_v9(p_token text,p_codigo text,p_stage text,p_operador text,p_data date,p_pecas integer default null,p_valor numeric default null)
returns json language plpgsql security definer set search_path=public,pg_temp as $$
declare u public.usuarios; ped public.pedidos; hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
select * into u from public._user(p_token);
if u.id is null or u.papel is null or (u.papel<>'gerente' and u.papel<>p_stage) then return json_build_object('ok',false,'msg','Não autorizado para esta estação');end if;
if p_stage is null or p_stage not in ('risco','enfesto','corte','nota') then return json_build_object('ok',false,'msg','Etapa inválida');end if;
if p_data is null or p_data>hoje then return json_build_object('ok',false,'msg','Informe uma data válida até hoje');end if;
if p_stage='nota' and (p_pecas is null or p_pecas<=0 or p_valor is null or p_valor<=0 or p_valor<>round(p_valor,2) or p_valor>=10000000000 or p_valor='NaN'::numeric) then return json_build_object('ok',false,'msg','Informe peças e valor positivo com até duas casas decimais');end if;
select * into ped from public.pedidos where codigo=upper(btrim(p_codigo)) for update;
if ped.id is null then return json_build_object('ok',false,'msg','Código não encontrado');end if;
if (p_stage='risco' and ped.risco) or (p_stage='enfesto' and ped.enfesto) or (p_stage='corte' and ped.corte) or (p_stage='nota' and ped.nota) then return json_build_object('ok',false,'msg','Etapa já bipada. Nenhum valor foi alterado.');end if;
if (p_stage='enfesto' and not ped.risco) or (p_stage='corte' and not ped.enfesto) or (p_stage='nota' and not ped.corte) then return json_build_object('ok',false,'msg','Fora de ordem: conclua a etapa anterior');end if;
update public.pedidos set risco=case when p_stage='risco' then true else risco end,enfesto=case when p_stage='enfesto' then true else enfesto end,corte=case when p_stage='corte' then true else corte end,nota=case when p_stage='nota' then true else nota end,pecas=case when p_stage='nota' then p_pecas else pecas end,valor=case when p_stage='nota' then p_valor else valor end where id=ped.id;
insert into public.eventos(pedido_id,codigo,stage,operador,station,data_bipagem) values(ped.id,ped.codigo,p_stage,coalesce(nullif(btrim(p_operador),''),u.username),p_stage,p_data);
return json_build_object('ok',true,'msg',ped.cliente||coalesce(' · '||nullif(ped.numero,''),''));
end;$$;
revoke all on function public.bipar_com_data_v9(text,text,text,text,date,integer,numeric) from public;
grant execute on function public.bipar_com_data_v9(text,text,text,text,date,integer,numeric) to anon,authenticated;

create or replace function public.editar_pedido_seguro_v9(p_token text,p_id uuid,p_campos jsonb,p_pecas integer default null)
returns json language plpgsql security definer set search_path=public,pg_temp as $$
declare u public.usuarios; ped public.pedidos; r json;
begin
select * into u from public._user(p_token);
if u.id is null or u.papel is distinct from 'gerente' then return json_build_object('ok',false,'msg','Só o gerente pode editar');end if;
select * into ped from public.pedidos where id=p_id for update;
if ped.id is null then return json_build_object('ok',false,'msg','Pedido não encontrado');end if;
if p_campos is null or jsonb_typeof(p_campos)<>'object' then return json_build_object('ok',false,'msg','Dados inválidos');end if;
if p_campos ? 'cliente' and length(btrim(coalesce(p_campos->>'cliente','')))=0 then return json_build_object('ok',false,'msg','Cliente obrigatório');end if;
if p_campos ? 'codigo' and length(btrim(coalesce(p_campos->>'codigo','')))=0 then return json_build_object('ok',false,'msg','Código obrigatório');end if;
if p_pecas is not null and p_pecas<0 then return json_build_object('ok',false,'msg','Peças inválidas');end if;
r:=public.editar_pedido(p_token,p_id,p_campos);
if (r->>'ok')::boolean is distinct from true then return r;end if;
if p_pecas is not null then update public.pedidos set pecas=p_pecas where id=p_id;end if;
return json_build_object('ok',true);
end;$$;
revoke all on function public.editar_pedido_seguro_v9(text,uuid,jsonb,integer) from public;
grant execute on function public.editar_pedido_seguro_v9(text,uuid,jsonb,integer) to anon,authenticated;
