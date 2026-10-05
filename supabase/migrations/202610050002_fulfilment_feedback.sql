begin;
-- Warnings are review notes, not failed order creation.
create or replace function public.review_order_import(bid uuid,iid uuid,operation text,column_mapping jsonb default '{}') returns void language plpgsql security definer set search_path='' as $$
declare b public.order_import_batches;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 select * into b from public.order_import_batches where business_id=bid and id=iid for update;
 if not found then raise exception 'Import unavailable'; end if;
 if operation='queue' and b.status='uploaded' then
  if not exists(select 1 from storage.objects where bucket_id='order-imports' and name=b.storage_path) then raise exception 'Upload not finished'; end if;
 elsif operation='revalidate' and b.status in ('awaiting_review','failed') and b.stage='validate' then
  if jsonb_typeof(column_mapping)<>'object' then raise exception 'Invalid mapping'; end if;
  delete from public.order_import_rows where batch_id=iid;
  update public.order_import_batches set mapping=column_mapping,total_rows=0,processed_rows=0,failed_rows=0,warning_rows=0 where id=iid;
 elsif operation='approve' and b.status='awaiting_review' then
  if not exists(select 1 from public.order_import_rows where batch_id=iid and status='pending') then raise exception 'No valid orders'; end if;
  update public.order_import_batches set stage='import',approved_by=auth.uid(),processed_rows=0 where id=iid;
 elsif operation='retry' and b.status in ('failed','completed_with_errors') then
  if b.stage='import' and not exists(select 1 from public.order_import_rows where batch_id=iid and status in ('pending','failed') and normalized_data is not null) then raise exception 'No failed work to retry. Correct invalid rows first.'; end if;
  if b.stage='import' then update public.order_import_rows set status='pending',errors='[]' where batch_id=iid and status='failed' and normalized_data is not null; end if;
 else raise exception 'Import changed; refresh'; end if;
 update public.order_import_batches set status='queued',lease_token=null,lease_until=null,error_message=null,completed_at=null where id=iid;
 perform public.write_audit(bid,'import_'||operation,'order_import_batches',iid);
end $$;
create or replace function public.process_order_import(iid uuid,token uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare b public.order_import_batches; r public.order_import_rows; oid uuid; n jsonb; actor uuid; previous_actor text; done boolean; cid uuid;
begin
 select * into b from public.order_import_batches where id=iid and lease_token=token and status='processing' and stage='import' for update;
 if not found then raise exception 'Lease lost'; end if;
 actor:=b.approved_by;
 if not exists(select 1 from public.business_members where business_id=b.business_id and user_id=actor and role in ('owner','admin')) then raise exception 'Approver no longer authorized'; end if;
 previous_actor:=current_setting('request.jwt.claim.sub',true);
 perform set_config('request.jwt.claim.sub',actor::text,true);
 for r in select * from public.order_import_rows where batch_id=iid and status='pending' order by row_number limit 25 for update loop
  begin
   n:=r.normalized_data;
   -- Serialize stable upstream references across different batches, including concurrent workers.
   if nullif(n->>'external_order_ref','') is not null then
    perform pg_advisory_xact_lock(hashtextextended(b.business_id::text||b.source||':'||(n->>'external_order_ref'),13));
    select id into oid from public.orders where business_id=b.business_id and source=b.source and external_order_ref=n->>'external_order_ref';
    if oid is not null then
     update public.order_import_rows set status='imported',order_id=oid,warnings=warnings||'["Existing external reference; reused order"]'::jsonb,processed_at=now() where id=r.id;
     continue;
    end if;
   end if;
   select id into cid from public.customers where business_id=b.business_id and phone=n->'order'->'customer'->>'phone' order by created_at limit 1;
   oid:=public.create_order(b.business_id,(n->'order')||jsonb_build_object('request_id',r.request_id)||case when cid is null then '{}'::jsonb else jsonb_build_object('customer_id',cid) end);
   update public.orders set import_batch_id=iid,source=b.source,external_order_ref=nullif(n->>'external_order_ref',''),delivery_state=n->>'state',delivery_area=coalesce(n->>'area',''),delivery_notes=coalesce(n->>'notes',''),collection_type=n->>'payment_type' where id=oid;
   update public.order_import_rows set status='imported',order_id=oid,processed_at=now() where id=r.id;
  exception when others then
   update public.order_import_rows set status='failed',errors='["Order could not be created. Review values and retry."]',processed_at=now() where id=r.id;
  end;
 end loop;
 done:=not exists(select 1 from public.order_import_rows where batch_id=iid and status='pending');
 update public.order_import_batches set successful_rows=(select count(*) from public.order_import_rows where batch_id=iid and status='imported'),
 failed_rows=(select count(*) from public.order_import_rows where batch_id=iid and status='failed'),
 warning_rows=(select count(*) from public.order_import_rows where batch_id=iid and warnings<>'[]'),
 processed_rows=(select count(*) from public.order_import_rows where batch_id=iid and status<>'pending'),lease_until=now()+interval '5 minutes',
 status=case when done then case when exists(select 1 from public.order_import_rows where batch_id=iid and status='failed') then 'completed_with_errors' else 'completed' end else 'processing' end,
 completed_at=case when done then now() end where id=iid;
 if done then
  insert into public.notifications(business_id,message) values(b.business_id,'Import '||b.filename||' finished. Review results in Fulfilment.');
  perform public.write_audit(b.business_id,'import_completed','order_import_batches',iid);
 end if;
 perform set_config('request.jwt.claim.sub',coalesce(previous_actor,''),true);
 return done;
end $$;
update public.order_import_batches set status='completed' where status='completed_with_errors' and failed_rows=0;
-- Persisted progress for explicit client refresh; safe, business-scoped projection.
create function public.import_batch_progress(bid uuid,ids uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if cardinality(ids)>30 then raise exception 'Too many batches'; end if;
 return coalesce((select jsonb_agg(to_jsonb(b)||jsonb_build_object('retryable_rows',(select count(*) from public.order_import_rows r where r.batch_id=b.id and r.status in ('pending','failed') and r.normalized_data is not null))) from public.order_import_batches b where b.business_id=bid and b.id=any(ids)),'[]');
end $$;
-- Completed work is read-only and still restricted to the currently assigned rider.
create function public.rider_delivery_history(bid uuid,page_number integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not exists(select 1 from public.business_members where business_id=bid and user_id=auth.uid() and role='rider' and delivery_active) then raise exception 'Unauthorized'; end if;
 if page_number not between 1 and 10000 then raise exception 'Invalid page'; end if;
 with finished as materialized (
 select f.id,f.version,case when o.status='cancelled' then 'cancelled' else f.delivery_status end as delivery_status,o.number,o.address,o.delivery_notes,o.collection_type,greatest(o.total_kobo-o.received_kobo,0) as expected_kobo,c.name,c.phone,f.delivered_at,
 coalesce(f.delivered_at,(select max(a.created_at) from public.delivery_attempts a where a.fulfilment_id=f.id),o.updated_at) as completed_at,
 (select jsonb_agg(jsonb_build_object('description',i.description,'quantity',i.quantity)) from public.order_items i where i.order_id=o.id) as items
 from public.fulfilments f join public.orders o on o.id=f.order_id join public.customers c on c.id=o.customer_id
 where f.business_id=bid and f.assigned_to=auth.uid() and (o.status='cancelled' or f.delivery_status in ('delivered','returned','cancelled'))
 ) select jsonb_build_object('count',(select count(*) from finished),'rows',coalesce((select jsonb_agg(x) from (select * from finished order by completed_at desc,id limit 20 offset (page_number-1)*20) x),'[]')) into result;
 return result;
end $$;
revoke all on function public.import_batch_progress(uuid,uuid[]),public.rider_delivery_history(uuid,integer) from public,anon,authenticated;
grant execute on function public.import_batch_progress(uuid,uuid[]),public.rider_delivery_history(uuid,integer) to authenticated;
commit;
