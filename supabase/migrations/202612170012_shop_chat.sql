begin;
create table public.th_shop_messages (
 id bigint generated always as identity primary key,
 product_id uuid not null references public.th_products(id),
 buyer_id uuid not null references public.th_profiles(id),
 sender_id uuid not null references public.th_profiles(id),
 request_id uuid not null,
 body text not null check(char_length(btrim(body)) between 1 and 2000),
 sent_at bigint not null default public.th_now(),
 unique(sender_id,request_id)
);
create index th_chat_thread on public.th_shop_messages(product_id,buyer_id,id desc);
create index th_chat_buyer on public.th_shop_messages(buyer_id,id desc);
alter table public.th_shop_messages enable row level security;
revoke all on public.th_shop_messages from public,anon,authenticated;
alter function public.th_api(text,jsonb) rename to th_api_v11_base;
revoke all on function public.th_api_v11_base(text,jsonb) from public,anon,authenticated;
create function public.th_api(action text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid; pid uuid; buyer uuid; owner_uid uuid; available boolean;
 content text; request_id_in uuid; result jsonb;
begin
 if action='snapshot' then
  return public.th_api_v11_base(action,payload)||jsonb_build_object('shopChat',true);
 end if;
 if action not in ('chat_inbox','chat_read','chat_send') then
  return public.th_api_v11_base(action,payload);
 end if;
 actor:=public.th_require_user();
 if action='chat_inbox' then
  select coalesce(jsonb_agg(t.item order by t.id desc),'[]') into result from (
   select distinct on(m.product_id,m.buyer_id) m.id,jsonb_build_object(
    'productId',m.product_id,'buyerId',m.buyer_id,'title',p.title,
    'name',case when s.user_id=actor then b.name else s.name end,
    'last',left(m.body,100),'at',m.sent_at,'mine',m.sender_id=actor) item
   from public.th_shop_messages m join public.th_products p on p.id=m.product_id
   join public.th_shops s on s.id=p.shop_id join public.th_profiles b on b.id=m.buyer_id
   where actor in (m.buyer_id,s.user_id) order by m.product_id,m.buyer_id,m.id desc
  ) t;
  return jsonb_build_object('threads',result);
 end if;
 pid:=(payload->>'productId')::uuid;
 buyer:=coalesce((payload->>'buyerId')::uuid,actor);
 select s.user_id,p.status='active' and s.status='verified' into owner_uid,available
 from public.th_products p join public.th_shops s on s.id=p.shop_id where p.id=pid;
 if owner_uid is null or owner_uid=buyer or actor not in (buyer,owner_uid) then
  raise exception using errcode='PT403',message='Forbidden';
 end if;
 if (actor=owner_uid or not available) and not exists(
  select 1 from public.th_shop_messages where product_id=pid and buyer_id=buyer
 ) then raise exception using errcode='PT403',message='Forbidden'; end if;
 if action='chat_send' then
  perform public.th_limit(actor,'chat_send',30,60);
  content:=public.th_text(payload->'text','Message',1,2000);
  request_id_in:=(payload->>'requestId')::uuid;
  if request_id_in is null then raise exception using errcode='PT400',message='Invalid request'; end if;
  insert into public.th_shop_messages(product_id,buyer_id,sender_id,request_id,body)
   values(pid,buyer,actor,request_id_in,content) on conflict(sender_id,request_id) do nothing;
  if not found and not exists(select 1 from public.th_shop_messages where sender_id=actor
   and request_id=request_id_in and product_id=pid and buyer_id=buyer and body=content)
  then raise exception using errcode='PT409',message='Request conflict'; end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('mine',m.sender_id=actor,'text',m.body,'at',m.sent_at)
 order by m.id),'[]') into result from (
  select * from public.th_shop_messages where product_id=pid and buyer_id=buyer order by id desc limit 100
 ) m;
 return jsonb_build_object('messages',result);
end $$;
revoke all on function public.th_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.th_api(text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
