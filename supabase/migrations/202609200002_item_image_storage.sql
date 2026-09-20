begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('order-item-images','order-item-images',false,5242880,array['image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/webp'];
create function public.item_image_member(object_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.business_members where business_id::text=split_part(object_name,'/',1) and user_id=auth.uid());
$$;
revoke all on function public.item_image_member(text) from public,anon;
grant execute on function public.item_image_member(text) to authenticated;
create policy item_images_read on storage.objects for select to authenticated using(bucket_id='order-item-images' and public.item_image_member(name));
create policy item_images_upload on storage.objects for insert to authenticated with check(bucket_id='order-item-images' and public.item_image_member(name) and split_part(name,'/',2)=auth.uid()::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$');
-- Files are immutable. Removing an item does not destroy images referenced by another order.
-- Unreferenced uploads are cleaned with the Storage API by a privileged maintenance job.
commit;
