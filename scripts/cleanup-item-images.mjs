// Maintenance only, not shipped to the browser. Dry-run unless --apply is supplied.
import {createClient} from '@supabase/supabase-js';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!key)throw new Error('Provide the project URL and a server-only service role key for maintenance.');
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const bucket=db.storage.from('order-item-images');
const cutoff=Date.now()-7*86400000;
async function* list(prefix){for(let offset=0;;offset+=100){const {data,error}=await bucket.list(prefix,{limit:100,offset,sortBy:{column:'name',order:'asc'}});if(error)throw error;for(const item of data)yield item;if(data.length<100)break;}}
const candidates=[];
for await(const business of list('')){
 if(business.id)continue;
 for await(const member of list(business.name)){
  if(member.id)continue;
  for await(const file of list(`${business.name}/${member.name}`)){
   if(!file.id||!file.created_at||new Date(file.created_at).getTime()>cutoff)continue;
   const path=`${business.name}/${member.name}/${file.name}`;
   const {data,error}=await db.from('order_items').select('id').eq('image_path',path).limit(1);if(error)throw error;
   if(!data.length)candidates.push(path);
  }
 }
}
console.log(`${candidates.length} unreferenced images older than seven days.`);
if(process.argv.includes('--apply')){
 for(const path of candidates){
  // Recheck immediately before deletion to reduce races with a resumed draft.
  const {data,error}=await db.from('order_items').select('id').eq('image_path',path).limit(1);if(error)throw error;if(data.length)continue;
  const result=await bucket.remove([path]);if(result.error)throw result.error;
 }
 console.log('Cleanup complete.');
}else console.log('Dry run. Review retention requirements before rerunning with --apply.');
