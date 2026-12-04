alter table cortes_internal.pedido_requests alter column pedido_id drop not null;
alter table cortes_internal.pedido_requests drop constraint pedido_requests_pedido_id_fkey;
alter table cortes_internal.pedido_requests add constraint pedido_requests_pedido_id_fkey foreign key(pedido_id) references public.pedidos(id) on delete set null;
create or replace function public.bipar_com_data_v9(p_token text,p_codigo text,p_stage text,p_operador text,p_data date,p_pecas integer default null,p_valor numeric default null)
returns json language plpgsql security definer set search_path=public,pg_temp as $$
declare u public.usuarios; ped public.pedidos; hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
select * into u from public._user(p_token);
if u.id is null or u.papel is null or (u.papel<>'gerente' and u.papel<>p_stage) then return json_build_object('ok',false,'msg','Não autorizado para esta estação');end if;
if p_stage is null or p_stage not in ('risco','enfesto','corte','nota') then return json_build_object('ok',false,'msg','Etapa inválida');end if;
if p_stage<>'nota' then p_data:=hoje;end if;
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
