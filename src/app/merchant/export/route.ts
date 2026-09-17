import { requireMerchant } from '@/lib/auth';
export async function GET() {
  const { db, businessId } = await requireMerchant();
  // Stream bounded batches so exports do not copy an entire customer table into memory.
  const encoder = new TextEncoder(); let cursor: string | null = null; let done = false;
  const stream = new ReadableStream({
    async pull(controller) {
      if(done) { controller.close(); return; }
      let query=db.from('customers').select('id,name,phone,created_at').eq('business_id',businessId).order('id').limit(200);
      if(cursor) query=query.gt('id',cursor);
      const {data,error}=await query;
      if(error){controller.error(new Error('Export failed. Please retry.'));return;}
      for(const row of data ?? [])controller.enqueue(encoder.encode(JSON.stringify(row)+'\n'));
      done=!data || data.length<200; cursor=data?.at(-1)?.id ?? cursor;
    },
  });
  return new Response(stream,{headers:{'Content-Type':'application/x-ndjson','Content-Disposition':'attachment; filename="customers.ndjson"','Cache-Control':'private, no-store'}});
}
