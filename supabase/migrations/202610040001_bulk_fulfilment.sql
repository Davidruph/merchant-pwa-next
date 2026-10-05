begin;
-- Riders use the existing team identity, without inheriting broad commerce access.
alter table public.business_members drop constraint business_members_role_check;
alter table public.business_members add constraint business_members_role_check check(role in ('owner','admin','staff','rider'));
alter table public.business_invitations drop constraint business_invitations_role_check;
alter table public.business_invitations add constraint business_invitations_role_check check(role in ('admin','staff','rider'));
create or replace function public.is_member(bid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.business_members where business_id=bid and user_id=auth.uid() and role in ('owner','admin','staff'));
$$;
create policy own_membership on public.business_members for select to authenticated using(user_id=auth.uid());
create policy rider_business on public.businesses for select to authenticated using(exists(select 1 from public.business_members m where m.business_id=id and m.user_id=auth.uid()));
alter table public.business_members add column delivery_active boolean not null default true;
alter table public.business_members add column delivery_phone text not null default '' check(length(delivery_phone)<=25);
alter table public.business_members add column delivery_states text[] not null default '{}';

create table public.order_import_batches (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 uploaded_by uuid not null references auth.users, approved_by uuid references auth.users,
 source text not null check(length(source) between 1 and 80), filename text not null check(length(filename) between 1 and 240),
 storage_path text not null unique, mapping jsonb not null default '{}', headers jsonb not null default '[]',
 status text not null default 'uploaded' check(status in ('uploaded','queued','processing','awaiting_review','completed','completed_with_errors','failed')),
 stage text not null default 'validate' check(stage in ('validate','import')),
 total_rows integer not null default 0, processed_rows integer not null default 0,
 successful_rows integer not null default 0, warning_rows integer not null default 0, failed_rows integer not null default 0,
 lease_token uuid, lease_until timestamptz, error_message text,
 created_at timestamptz not null default now(), started_at timestamptz, completed_at timestamptz,
 file_deleted_at timestamptz, unique(business_id,id)
);
create index import_queue on public.order_import_batches(status,lease_until,created_at);
create table public.order_import_rows (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, batch_id uuid not null,
 row_number integer not null check(row_number>0), request_id uuid not null default gen_random_uuid(),
 raw_data jsonb not null, normalized_data jsonb, errors jsonb not null default '[]', warnings jsonb not null default '[]',
 status text not null check(status in ('pending','failed','imported')), order_id uuid, processed_at timestamptz,
 foreign key(business_id,batch_id) references public.order_import_batches(business_id,id) on delete cascade,
 foreign key(business_id,order_id) references public.orders(business_id,id) deferrable initially deferred, unique(batch_id,row_number)
);
create index import_rows_pending on public.order_import_rows(batch_id,status,row_number);
alter table public.orders add column import_batch_id uuid references public.order_import_batches deferrable initially deferred;
alter table public.orders add column source text;
alter table public.orders add column external_order_ref text;
alter table public.orders add column delivery_state text not null default '';
alter table public.orders add column delivery_area text not null default '';
alter table public.orders add column delivery_notes text not null default '';
alter table public.orders add column collection_type text check(collection_type in ('cod','prepaid'));
create unique index order_external_ref on public.orders(business_id,source,external_order_ref) where external_order_ref is not null;
create index orders_delivery_filter on public.orders(business_id,delivery_state,delivery_area);
alter table public.fulfilments add column assigned_to uuid;
alter table public.fulfilments add column assigned_by uuid;
alter table public.fulfilments add column assigned_at timestamptz;
alter table public.fulfilments add column version integer not null default 1;
alter table public.fulfilments add column delivery_status text not null default 'assigned' check(delivery_status in ('assigned','out_for_delivery','delivered','failed','rescheduled','returned','cancelled'));
alter table public.fulfilments add constraint fulfilment_member foreign key(business_id,assigned_to) references public.business_members(business_id,user_id) deferrable initially deferred;
update public.fulfilments f set delivery_status=o.status from public.orders o where o.id=f.order_id and o.status in ('out_for_delivery','delivered','cancelled');
create index rider_assignments on public.fulfilments(business_id,assigned_to,delivery_status);
create table public.delivery_attempts (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 fulfilment_id uuid not null references public.fulfilments on delete cascade, order_id uuid not null,
 rider_id uuid not null, actor_id uuid not null, status text not null, note text not null default '' check(length(note)<=500),
 amount_kobo bigint check(amount_kobo between 0 and 2000000000), expected_kobo bigint,
 created_at timestamptz not null default now(), foreign key(business_id,order_id) references public.orders(business_id,id) deferrable initially deferred,
 unique(business_id,id)
);
create unique index one_delivery_collection on public.delivery_attempts(order_id) where status='delivered';
create table public.collection_reviews (
 attempt_id uuid primary key references public.delivery_attempts on delete cascade, business_id uuid not null references public.businesses on delete cascade,
 accepted boolean not null, reviewed_by uuid not null, reason text not null check(length(reason) between 1 and 500), created_at timestamptz not null default now()
);
create table public.rider_remittances (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 rider_id uuid not null, request_id uuid not null, amount_kobo bigint not null check(amount_kobo between 1 and 2000000000),
 method text not null check(method in ('cash','bank_transfer')), reference text check(length(reference)<=120),
 recorded_by uuid not null, recorded_at timestamptz not null default now(), verified_by uuid, verified_at timestamptz,
 foreign key(business_id,rider_id) references public.business_members(business_id,user_id) deferrable initially deferred, unique(business_id,request_id)
);
create unique index remittance_reference on public.rider_remittances(business_id,lower(reference)) where reference is not null;
create table public.rider_adjustments (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses on delete cascade,
 rider_id uuid not null, request_id uuid not null, amount_kobo bigint not null check(amount_kobo between -2000000000 and 2000000000 and amount_kobo<>0),
 reason text not null check(length(reason) between 3 and 500), actor_id uuid not null, created_at timestamptz not null default now(),
 foreign key(business_id,rider_id) references public.business_members(business_id,user_id) deferrable initially deferred, unique(business_id,request_id)
);
do $$ declare t text; begin
 foreach t in array array['order_import_batches','order_import_rows','delivery_attempts','collection_reviews','rider_remittances','rider_adjustments'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy operations_read on public.%I for select to authenticated using(public.is_manager(business_id))',t);
 end loop;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('order-imports','order-imports',false,5242880,array['text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/octet-stream']);
create policy import_upload on storage.objects for insert to authenticated with check(bucket_id='order-imports' and exists(select 1 from public.order_import_batches b where b.storage_path=name and b.status='uploaded' and b.uploaded_by=auth.uid() and public.is_manager(b.business_id)));
create policy import_read on storage.objects for select to authenticated using(bucket_id='order-imports' and exists(select 1 from public.order_import_batches b where b.storage_path=name and public.is_manager(b.business_id)));

create function public.prepare_order_import(bid uuid,filename text,source text) returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.order_import_batches; iid uuid:=gen_random_uuid();
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 perform pg_advisory_xact_lock(hashtextextended(bid::text,12));
 if (select count(*) from public.order_import_batches where business_id=bid and created_at>now()-interval '1 hour')>=20 then raise exception 'Import limit reached; retry later'; end if;
 if filename !~* '\.(csv|xlsx)$' then raise exception 'CSV or XLSX required'; end if;
 insert into public.order_import_batches(id,business_id,uploaded_by,filename,source,storage_path)
 values(iid,bid,auth.uid(),filename,source,bid::text||'/'||iid::text||'/original.'||lower(substring(filename from '[^.]+$'))) returning * into b;
 perform public.write_audit(bid,'import_uploaded','order_import_batches',iid);
 return to_jsonb(b);
end $$;
create function public.review_order_import(bid uuid,iid uuid,operation text,column_mapping jsonb default '{}') returns void language plpgsql security definer set search_path='' as $$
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
  if b.stage='import' then update public.order_import_rows set status='pending',errors='[]' where batch_id=iid and status='failed' and normalized_data is not null; end if;
 else raise exception 'Import changed; refresh'; end if;
 update public.order_import_batches set status='queued',lease_token=null,lease_until=null,error_message=null,completed_at=null where id=iid;
 perform public.write_audit(bid,'import_'||operation,'order_import_batches',iid);
end $$;
-- Service-only lease fencing: stale workers cannot write after another worker claims the job.
create function public.claim_order_import() returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.order_import_batches;
begin
 select * into b from public.order_import_batches where status='queued' or (status='processing' and lease_until<now()) order by created_at for update skip locked limit 1;
 if not found then return null; end if;
 update public.order_import_batches set status='processing',lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',started_at=coalesce(started_at,now()) where id=b.id returning * into b;
 return to_jsonb(b);
end $$;
create function public.stage_order_import(iid uuid,token uuid,records jsonb,columns jsonb,finished boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare b public.order_import_batches; r jsonb;
begin
 select * into b from public.order_import_batches where id=iid and lease_token=token and status='processing' and stage='validate' for update;
 if not found then raise exception 'Lease lost'; end if;
 if jsonb_array_length(records)>50 then raise exception 'Chunk too large'; end if;
 for r in select * from jsonb_array_elements(records) loop
 insert into public.order_import_rows(business_id,batch_id,row_number,raw_data,normalized_data,errors,warnings,status)
 values(b.business_id,iid,(r->>'row_number')::integer,r->'raw_data',nullif(r->'normalized_data','null'),r->'errors',r->'warnings',case when jsonb_array_length(r->'errors')>0 then 'failed' else 'pending' end)
 on conflict(batch_id,row_number) do nothing;
 end loop;
 update public.order_import_batches set headers=columns,total_rows=(select count(*) from public.order_import_rows where batch_id=iid),
 processed_rows=(select count(*) from public.order_import_rows where batch_id=iid),
 failed_rows=(select count(*) from public.order_import_rows where batch_id=iid and status='failed'),
 warning_rows=(select count(*) from public.order_import_rows where batch_id=iid and warnings<>'[]'),lease_until=now()+interval '5 minutes',
 status=case when finished then 'awaiting_review' else 'processing' end where id=iid;
 if finished then insert into public.notifications(business_id,message) values(b.business_id,'Import '||b.filename||' is ready for review. No orders have been created yet.'); end if;
end $$;
create function public.fail_order_import(iid uuid,token uuid) returns void language plpgsql security definer set search_path='' as $$
declare b public.order_import_batches;
begin
 update public.order_import_batches set status='failed',error_message='Processing stopped. Check the file or retry.',lease_until=null where id=iid and lease_token=token and status='processing' returning * into b;
 if found then insert into public.notifications(business_id,message) values(b.business_id,'Import '||b.filename||' failed. Review it in Fulfilment.'); end if;
end $$;
create function public.process_order_import(iid uuid,token uuid) returns boolean language plpgsql security definer set search_path='' as $$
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
 status=case when done then case when exists(select 1 from public.order_import_rows where batch_id=iid and (status='failed' or warnings<>'[]')) then 'completed_with_errors' else 'completed' end else 'processing' end,
 completed_at=case when done then now() end where id=iid;
 if done then
  insert into public.notifications(business_id,message) values(b.business_id,'Import '||b.filename||' finished. Review results in Fulfilment.');
  perform public.write_audit(b.business_id,'import_completed','order_import_batches',iid);
 end if;
 perform set_config('request.jwt.claim.sub',coalesce(previous_actor,''),true);
 return done;
end $$;
create function public.configure_rider(bid uuid,uid uuid,phone text,states text[],active boolean default true) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 update public.business_members set delivery_phone=phone,delivery_states=states,delivery_active=active where business_id=bid and user_id=uid and role='rider';
 if not found then raise exception 'Rider unavailable'; end if;
 perform public.write_audit(bid,'configured_rider','business_members',uid);
end $$;
create function public.assign_deliveries(bid uuid,uid uuid,selections jsonb,override_area boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare m public.business_members; o public.orders; f public.fulfilments; selection jsonb;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if jsonb_typeof(selections)<>'array' or jsonb_array_length(selections) not between 1 and 100 then raise exception 'Select 1–100 orders'; end if;
 select * into m from public.business_members where business_id=bid and user_id=uid and role='rider' and delivery_active for share;
 if not found then raise exception 'Rider unavailable'; end if;
 for selection in select * from jsonb_array_elements(selections) order by value->>'id' loop
  select * into o from public.orders where business_id=bid and id=(selection->>'id')::uuid for update;
  if not found or o.revision is distinct from (selection->>'revision')::bigint or o.fulfilment<>'delivery' or o.status in ('delivered','cancelled') then raise exception 'Order changed or unavailable'; end if;
  if cardinality(m.delivery_states)>0 and not(o.delivery_state=any(m.delivery_states)) and not override_area then raise exception 'Outside rider coverage; confirm override'; end if;
  select * into f from public.fulfilments where order_id=o.id for update;
  if found and (f.version is distinct from (selection->>'version')::integer or f.delivery_status='delivered') then raise exception 'Assignment changed'; end if;
  insert into public.fulfilments(business_id,order_id,rider,rider_phone,assigned_to,assigned_by,assigned_at)
  values(bid,o.id,coalesce(m.name,'Rider'),m.delivery_phone,uid,auth.uid(),now())
  on conflict(order_id) do update set rider=excluded.rider,rider_phone=excluded.rider_phone,assigned_to=uid,assigned_by=auth.uid(),assigned_at=now(),delivery_status='assigned',version=public.fulfilments.version+1;
  update public.orders set revision=revision+1 where id=o.id;
  perform public.write_audit(bid,'assigned_delivery','fulfilments',(select id from public.fulfilments where order_id=o.id),o.id,jsonb_build_object('previous_rider',f.assigned_to,'rider',uid,'coverage_override',override_area));
 end loop;
end $$;
create function public.report_delivery(bid uuid,fid uuid,expected_version integer,target text,note text default '',collected bigint default null) returns void language plpgsql security definer set search_path='' as $$
declare f public.fulfilments; o public.orders; canonical text; allowed boolean;
begin
 -- Use the same order->fulfilment lock order as assignment and existing order edits.
 select o2.* into o from public.orders o2 join public.fulfilments f2 on f2.order_id=o2.id where f2.business_id=bid and f2.id=fid for update of o2;
 select * into f from public.fulfilments where business_id=bid and id=fid for update;
 if not found or f.assigned_to is null or not(public.is_manager(bid) or (f.assigned_to=auth.uid() and exists(select 1 from public.business_members where business_id=bid and user_id=auth.uid() and role='rider' and delivery_active))) then raise exception 'Unauthorized'; end if;
 if f.version is distinct from expected_version or o.status='cancelled' then raise exception 'Delivery changed; refresh'; end if;
 allowed:=(f.delivery_status in ('assigned','failed','rescheduled') and target in ('out_for_delivery','rescheduled','returned','cancelled')) or (f.delivery_status='out_for_delivery' and target in ('delivered','failed','rescheduled','returned'));
 if not coalesce(allowed,false) then raise exception 'Invalid delivery transition'; end if;
 if target in ('failed','rescheduled','returned','cancelled') and length(trim(coalesce(note,'')))<3 then raise exception 'A reason is required'; end if;
 if target='out_for_delivery' and not(o.credit_allowed or o.payment_status='paid') then raise exception 'Operations must approve credit or verify payment before dispatch'; end if;
 if target='delivered' and o.collection_type='cod' and (collected is null or collected<0 or collected>2000000000) then raise exception 'Enter COD collected in kobo'; end if;
 if (target<>'delivered' or o.collection_type is distinct from 'cod') and collected is not null then raise exception 'Only delivered COD can report collection'; end if;
 insert into public.delivery_attempts(business_id,fulfilment_id,order_id,rider_id,actor_id,status,note,amount_kobo,expected_kobo)
 values(bid,fid,o.id,f.assigned_to,auth.uid(),target,coalesce(note,''),collected,case when o.collection_type='cod' then greatest(o.total_kobo-o.received_kobo,0) end);
 update public.fulfilments set delivery_status=target,version=version+1,dispatched_at=case when target='out_for_delivery' then now() else dispatched_at end,delivered_at=case when target='delivered' then now() else delivered_at end where id=fid;
 canonical:=case when target in ('out_for_delivery','delivered') then target when target='cancelled' then 'cancelled' else null end;
 if canonical is not null and canonical<>o.status then
  update public.orders set status=canonical,revision=revision+1,updated_at=now() where id=o.id;
  insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,o.id,canonical,auth.uid());
 end if;
 -- Riders cannot call the generic audit writer (broad commerce membership intentionally excludes them).
 insert into public.audit_events(business_id,actor_id,actor_name,action,resource,resource_id,order_id,metadata)
 values(bid,auth.uid(),coalesce((select name from public.business_members where business_id=bid and user_id=auth.uid()),'Rider'),'delivery_'||target,'fulfilments',fid,o.id,jsonb_build_object('from',f.delivery_status,'to',target,'collected_kobo',collected,'note',note));
end $$;
create function public.review_collection(bid uuid,aid uuid,accept boolean,reason text) returns void language plpgsql security definer set search_path='' as $$
declare a public.delivery_attempts; o public.orders;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 select * into a from public.delivery_attempts where business_id=bid and id=aid and status='delivered' and amount_kobo is not null for update;
 if not found or exists(select 1 from public.collection_reviews where attempt_id=aid) then raise exception 'Collection unavailable or already reviewed'; end if;
 if accept and a.amount_kobo>0 then
  select * into o from public.orders where id=a.order_id for update;
  perform public.confirm_manual_payment(bid,jsonb_build_object('id',o.id,'request_id',aid,'amount_kobo',a.amount_kobo,'method','cash','confirmed',true,'expected_total',o.total_kobo,'expected_revision',o.revision,'note','Accepted rider COD collection'));
 end if;
 insert into public.collection_reviews(attempt_id,business_id,accepted,reviewed_by,reason) values(aid,bid,accept,auth.uid(),reason);
 perform public.write_audit(bid,'reviewed_collection','delivery_attempts',aid,a.order_id,jsonb_build_object('accepted',accept,'reason',reason));
end $$;
create function public.record_remittance(bid uuid,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare rid uuid; existing public.rider_remittances;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 perform pg_advisory_xact_lock(hashtextextended(bid::text||(payload->>'request_id'),14));
 select * into existing from public.rider_remittances where business_id=bid and request_id=(payload->>'request_id')::uuid;
 if found then
  if existing.rider_id is distinct from (payload->>'rider_id')::uuid or existing.amount_kobo is distinct from (payload->>'amount_kobo')::bigint or existing.method is distinct from payload->>'method' or existing.reference is distinct from nullif(trim(payload->>'reference'),'') then raise exception 'Request reference reused'; end if;
  return existing.id;
 end if;
 if not exists(select 1 from public.business_members where business_id=bid and user_id=(payload->>'rider_id')::uuid and role='rider') then raise exception 'Rider unavailable'; end if;
 insert into public.rider_remittances(business_id,rider_id,request_id,amount_kobo,method,reference,recorded_by)
 values(bid,(payload->>'rider_id')::uuid,(payload->>'request_id')::uuid,(payload->>'amount_kobo')::bigint,payload->>'method',nullif(trim(payload->>'reference'),''),auth.uid()) returning id into rid;
 perform public.write_audit(bid,'recorded_remittance','rider_remittances',rid);
 return rid;
end $$;
create function public.verify_remittance(bid uuid,rid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 update public.rider_remittances set verified_by=auth.uid(),verified_at=now() where business_id=bid and id=rid and verified_at is null;
 if not found then raise exception 'Remittance unavailable or already verified'; end if;
 perform public.write_audit(bid,'verified_remittance','rider_remittances',rid);
end $$;
create function public.adjust_rider_balance(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 insert into public.rider_adjustments(business_id,rider_id,request_id,amount_kobo,reason,actor_id)
 values(bid,(payload->>'rider_id')::uuid,(payload->>'request_id')::uuid,(payload->>'amount_kobo')::bigint,payload->>'reason',auth.uid()) returning id into rid;
 perform public.write_audit(bid,'adjusted_rider_balance','rider_adjustments',rid,null,payload-'request_id');
end $$;
-- Explicit projection: riders never receive broad order/customer/payment table access.
create function public.rider_deliveries(bid uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.business_members where business_id=bid and user_id=auth.uid() and role='rider' and delivery_active) then raise exception 'Unauthorized'; end if;
 return coalesce((select jsonb_agg(x) from (
 select f.id,f.version,f.delivery_status,o.number,o.address,o.delivery_notes,o.collection_type,greatest(o.total_kobo-o.received_kobo,0) as expected_kobo,c.name,c.phone,
 (select jsonb_agg(jsonb_build_object('description',i.description,'quantity',i.quantity)) from public.order_items i where i.order_id=o.id) as items
 from public.fulfilments f join public.orders o on o.id=f.order_id join public.customers c on c.id=o.customer_id
 where f.business_id=bid and f.assigned_to=auth.uid() and o.status<>'cancelled' and f.delivery_status not in ('delivered','returned','cancelled') order by f.assigned_at
 ) x),'[]'::jsonb);
end $$;
create function public.fulfilment_summary(bid uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 return jsonb_build_object(
 'statuses',(select coalesce(jsonb_agg(x),'[]') from (select coalesce(f.delivery_status,'unassigned') as status,count(*) as count from public.orders o left join public.fulfilments f on f.order_id=o.id where o.business_id=bid and o.fulfilment='delivery' and o.status<>'cancelled' group by 1) x),
 'states',(select coalesce(jsonb_agg(x),'[]') from (select delivery_state as state,count(*) as count from public.orders where business_id=bid and fulfilment='delivery' and status<>'cancelled' group by delivery_state) x),
 'riders',(select coalesce(jsonb_agg(x),'[]') from (select m.user_id,m.name,
 (select count(*) from public.fulfilments f where f.business_id=bid and f.assigned_to=m.user_id and f.delivery_status in ('assigned','out_for_delivery','rescheduled','failed')) as workload,
 coalesce((select sum(a.amount_kobo) from public.delivery_attempts a join public.collection_reviews r on r.attempt_id=a.id and r.accepted where a.business_id=bid and a.rider_id=m.user_id),0) as collected,
 coalesce((select sum(amount_kobo) from public.rider_remittances where business_id=bid and rider_id=m.user_id and verified_at is not null),0) as remitted,
 coalesce((select sum(amount_kobo) from public.rider_adjustments where business_id=bid and rider_id=m.user_id),0) as adjustments
 from public.business_members m where business_id=bid and role='rider') x));
end $$;
-- Never allow new security-definer RPCs to inherit PostgreSQL's public EXECUTE default.
do $$ declare p record; begin
 for p in select oid::regprocedure as signature,proname from pg_proc where pronamespace='public'::regnamespace and proname=any(array['prepare_order_import','review_order_import','claim_order_import','stage_order_import','fail_order_import','process_order_import','configure_rider','assign_deliveries','report_delivery','review_collection','record_remittance','verify_remittance','adjust_rider_balance','rider_deliveries','fulfilment_summary']) loop
 execute format('revoke all on function %s from public,anon,authenticated',p.signature);
 if p.proname=any(array['claim_order_import','stage_order_import','fail_order_import','process_order_import']) then
 execute format('grant execute on function %s to service_role',p.signature);
 else execute format('grant execute on function %s to authenticated',p.signature); end if;
 end loop;
end $$;
grant select,update on public.order_import_batches to service_role;
create or replace function public.advance_order(bid uuid,payload jsonb) returns void language plpgsql security definer set search_path='' as $$
declare o public.orders; target text := payload->>'status';
begin
 if not public.is_member(bid) then raise exception 'Unauthorized'; end if;
 select * into o from public.orders where business_id=bid and id=(payload->>'id')::uuid for update;
 if o.id is null then raise exception 'Order unavailable'; end if;
 if target in ('out_for_delivery','delivered') and exists(select 1 from public.fulfilments where order_id=o.id and assigned_to is not null) then raise exception 'Use the assigned delivery workflow'; end if;
 if o.status=target then return; end if;
 if not ((o.status='processing' and target='ready') or (o.status='ready' and target=case when o.fulfilment='delivery' then 'out_for_delivery' else 'delivered' end) or (o.status='out_for_delivery' and target='delivered') or (o.status in ('awaiting_payment','processing','ready') and target='cancelled')) then raise exception 'Invalid status transition'; end if;
 update public.orders set status=target,updated_at=now() where id=o.id;
 insert into public.order_status_history(business_id,order_id,status,actor_id) values(bid,o.id,target,auth.uid());
 if target in ('out_for_delivery','delivered') then
 insert into public.fulfilments(business_id,order_id,rider,rider_phone,dispatched_at,delivered_at)
 values(bid,o.id,coalesce(payload->>'rider',''),coalesce(payload->>'rider_phone',''),case when target='out_for_delivery' then now() end,case when target='delivered' then now() end)
 on conflict(order_id) do update set delivered_at=case when target='delivered' then now() else public.fulfilments.delivered_at end;
 end if;
 insert into public.notifications(business_id,message) values(bid,'Order ORD-'||o.number||': '||replace(target,'_',' '));
end $$;

create function public.correct_import_row(bid uuid,rid uuid,previous_raw jsonb,record jsonb) returns void language plpgsql security definer set search_path='' as $$
declare r public.order_import_rows; b public.order_import_batches;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 select b2.* into b from public.order_import_batches b2 join public.order_import_rows r2 on r2.batch_id=b2.id where r2.business_id=bid and r2.id=rid for update of b2;
 if not found or b.status not in ('awaiting_review','completed_with_errors','failed') then raise exception 'Batch is not editable'; end if;
 select * into r from public.order_import_rows where id=rid for update;
 if r.status='imported' or r.raw_data is distinct from previous_raw then raise exception 'Row changed; refresh'; end if;
 if jsonb_typeof(record->'raw_data')<>'array' or jsonb_typeof(record->'errors')<>'array' or jsonb_typeof(record->'warnings')<>'array' then raise exception 'Invalid row'; end if;
 update public.order_import_rows set raw_data=record->'raw_data',normalized_data=nullif(record->'normalized_data','null'),errors=record->'errors',warnings=record->'warnings',status=case when jsonb_array_length(record->'errors')>0 then 'failed' else 'pending' end where id=rid;
 update public.order_import_batches set status='awaiting_review',error_message=null,failed_rows=(select count(*) from public.order_import_rows where batch_id=b.id and status='failed'),warning_rows=(select count(*) from public.order_import_rows where batch_id=b.id and warnings<>'[]') where id=b.id;
 perform public.write_audit(bid,'corrected_import_row','order_import_rows',rid,null,jsonb_build_object('batch_id',b.id,'row_number',r.row_number));
end $$;
create function public.fulfilment_orders(bid uuid,filters jsonb default '{}',page_number integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if page_number not between 1 and 10000 then raise exception 'Invalid page'; end if;
 with matching as materialized (
 select o.id,o.number,o.revision,o.status,o.collection_type,o.delivery_state,o.delivery_area,o.address,o.total_kobo,o.received_kobo,o.credit_allowed,o.created_at,
 jsonb_build_object('name',c.name) as customers,
 case when f.id is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('id',f.id,'version',f.version,'assigned_to',f.assigned_to,'delivery_status',f.delivery_status)) end as fulfilments
 from public.orders o join public.customers c on c.id=o.customer_id left join public.fulfilments f on f.order_id=o.id
 where o.business_id=bid and o.fulfilment='delivery'
 and (coalesce(filters->>'state','')='' or o.delivery_state=filters->>'state')
 and (coalesce(filters->>'area','')='' or position(lower(filters->>'area') in lower(o.delivery_area))>0)
 and (coalesce(filters->>'payment','')='' or o.collection_type=filters->>'payment')
 and (coalesce(filters->>'batch','')='' or o.import_batch_id::text=filters->>'batch')
 and (coalesce(filters->>'date','')='' or (o.created_at at time zone 'Africa/Lagos')::date>=nullif(filters->>'date','')::date)
 and (coalesce(filters->>'rider','')='' or (filters->>'rider'='unassigned' and f.assigned_to is null) or f.assigned_to::text=filters->>'rider')
 and (coalesce(filters->>'status','')='' or (filters->>'status'='unassigned' and f.assigned_to is null) or f.delivery_status=filters->>'status')
 ) select jsonb_build_object('count',(select count(*) from matching),'rows',coalesce((select jsonb_agg(x) from (select * from matching order by created_at desc,id limit 50 offset (page_number-1)*50) x),'[]')) into result;
 return result;
end $$;
revoke all on function public.correct_import_row(uuid,uuid,jsonb,jsonb),public.fulfilment_orders(uuid,jsonb,integer) from public,anon,authenticated;
grant execute on function public.correct_import_row(uuid,uuid,jsonb,jsonb),public.fulfilment_orders(uuid,jsonb,integer) to authenticated;

create function public.pending_collections(bid uuid,page_number integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if page_number not between 1 and 10000 then raise exception 'Invalid page'; end if;
 with pending as materialized (select a.id,a.order_id,a.rider_id,a.amount_kobo,a.expected_kobo,a.note,a.created_at from public.delivery_attempts a where a.business_id=bid and a.status='delivered' and a.amount_kobo is not null and not exists(select 1 from public.collection_reviews r where r.attempt_id=a.id))
 select jsonb_build_object('count',(select count(*) from pending),'rows',coalesce((select jsonb_agg(x) from (select * from pending order by created_at,id limit 50 offset (page_number-1)*50) x),'[]')) into result;
 return result;
end $$;
revoke all on function public.pending_collections(uuid,integer) from public,anon,authenticated;
grant execute on function public.pending_collections(uuid,integer) to authenticated;
create function public.fulfilment_period(bid uuid,from_day date,to_day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_manager(bid) then raise exception 'Unauthorized'; end if;
 if from_day is null or to_day is null or to_day<from_day or to_day-from_day>366 then raise exception 'Select up to one year'; end if;
 return jsonb_build_object('new_orders',(select count(*) from public.orders where business_id=bid and import_batch_id is not null and (created_at at time zone 'Africa/Lagos')::date between from_day and to_day),
 'collected',(select coalesce(sum(a.amount_kobo),0) from public.delivery_attempts a join public.collection_reviews r on r.attempt_id=a.id and r.accepted where a.business_id=bid and (a.created_at at time zone 'Africa/Lagos')::date between from_day and to_day),
 'remitted',(select coalesce(sum(amount_kobo),0) from public.rider_remittances where business_id=bid and verified_at is not null and (verified_at at time zone 'Africa/Lagos')::date between from_day and to_day));
end $$;
revoke all on function public.fulfilment_period(uuid,date,date) from public,anon,authenticated;
grant execute on function public.fulfilment_period(uuid,date,date) to authenticated;

commit;
