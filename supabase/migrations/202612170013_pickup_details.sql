begin;
alter table public.th_order_delivery add column pickup jsonb, add column initial_pickup jsonb;
alter function public.th_delivery_info(uuid) rename to th_delivery_info_v12;
create function public.th_delivery_info(oid uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare info jsonb:=public.th_delivery_info_v12(oid);
begin
 if info->>'delivery'='pickup' then
  return info||jsonb_build_object('pickup',(select pickup from public.th_order_delivery where order_id=oid));
 end if;
 return info;
end$$;
revoke all on function public.th_delivery_info(uuid) from public,anon,authenticated;

alter function public.th_api(text,jsonb) rename to th_api_v12_base;
revoke all on function public.th_api_v12_base(text,jsonb) from public,anon,authenticated;
create function public.th_api(action text,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid; oid uuid; plan jsonb:=payload->'pickup'; moment text; answer jsonb; previous jsonb; retry boolean;
begin
 if action not in ('reserve','order_delivery') then return public.th_api_v12_base(action,payload);end if;
 uid:=public.th_require_user();
 if plan is not null then
  if payload->>'delivery' is distinct from 'pickup' or jsonb_typeof(plan)<>'object' then raise exception using errcode='PT400',message='Invalid pickup';end if;
  moment:=public.th_text(plan->'at','Pickup time',16,16);
  if moment !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-2][0-9]:[0-5][0-9]$' or substring(moment,12,2)::int>23 then raise exception using errcode='PT400',message='Invalid pickup time';end if;
  begin
   if moment::timestamp at time zone 'Asia/Bangkok' <= clock_timestamp() then raise exception using errcode='PT400',message='Pickup must be in the future';end if;
  exception when datetime_field_overflow or invalid_datetime_format then raise exception using errcode='PT400',message='Invalid pickup time';end;
  plan:=jsonb_build_object('at',moment,'place',public.th_text(plan->'place','Pickup place',3,180),'contact',public.th_text(plan->'contact','Pickup contact',2,100));
 end if;
 if action='reserve' then
  perform pg_advisory_xact_lock(hashtextextended('reserve:'||uid::text||':'||btrim($2->>'requestKey'),0));
  select exists(select 1 from public.th_orders where user_id=uid and request_key=btrim($2->>'requestKey')
   union all select 1 from public.th_sample_orders where user_id=uid and request_key=btrim($2->>'requestKey')) into retry;
 end if;
 answer:=public.th_api_v12_base(action,payload-'pickup');
 if action='reserve' then
  oid:=(answer->>'orderId')::uuid;
  if retry then
   select initial_pickup into previous from public.th_order_delivery where order_id=oid and user_id=uid;
   if previous is distinct from plan then raise exception using errcode='PT409',message='Different pickup on retry';end if;
   return answer;
  end if;
 else oid:=(payload->>'orderId')::uuid;
 end if;
 update public.th_order_delivery set pickup=plan,initial_pickup=case when action='reserve' then plan else initial_pickup end where order_id=oid and user_id=uid;
 if not found then raise exception using errcode='PT409',message='Delivery unavailable';end if;
 if action='reserve' then return answer||jsonb_build_object('state',public.th_snapshot());end if;
 return public.th_snapshot();
end$$;
revoke all on function public.th_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.th_api(text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
