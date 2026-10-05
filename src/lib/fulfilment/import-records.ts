import { orderSchema, toKobo } from '../domain/schemas';

export const IMPORT_FIELDS = ['external_order_ref','customer_name','customer_phone','product','quantity','amount','state','delivery_address','delivery_area','payment_type','notes'] as const;
export type ImportField = typeof IMPORT_FIELDS[number];
export type ColumnMapping = Partial<Record<ImportField,string>>;
export const STATES = ['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara'];
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 10000;
export type OrderImportRecord = { external_order_ref:string; state:string; area:string; notes:string; payment_type:'cod'|'prepaid'; order: ReturnType<typeof orderSchema.parse> };
export type StagedRow = {row_number:number;raw_data:Record<string,string>[];normalized_data:OrderImportRecord|null;errors:string[];warnings:string[]};
const aliases: Record<ImportField,string[]> = {
 external_order_ref:['external_order_ref','order_ref','order_id'],customer_name:['customer_name','name','customer'],customer_phone:['customer_phone','phone','phone_number'],
 product:['product','item','description'],quantity:['quantity','qty'],amount:['amount','unit_price','price'],state:['state'],delivery_address:['delivery_address','address'],delivery_area:['delivery_area','city','area'],payment_type:['payment_type','payment_method'],notes:['notes','note'],
};
const key=(value:string)=>value.trim().toLowerCase().replace(/[\s-]+/g,'_');
export function normalizePhone(value:string) {
 let phone=value.replace(/[\s()\-\u200e\u200f]/g,'');
 if(/^0[789]\d{9}$/.test(phone))phone='+234'+phone.slice(1);
 else if(/^234[789]\d{9}$/.test(phone))phone='+'+phone;
 else if(phone.startsWith('00'))phone='+'+phone.slice(2);
 if(!/^\+[1-9]\d{6,14}$/.test(phone))throw new Error('Use a Nigerian mobile number or international number beginning with +.');
 return phone;
}
export function normalizeImportRows(rows:Record<string,string>[],mapping:ColumnMapping={}):StagedRow[] {
 if(!rows.length||rows.length>MAX_IMPORT_ROWS)throw new Error(`Provide 1–${MAX_IMPORT_ROWS} data rows.`);
 const groups=new Map<string,{raw:Record<string,string>[];values:Record<ImportField,string>[];row:number}>();
 for(const [index,raw] of rows.entries()) {
  const normalized=Object.fromEntries(Object.entries(raw).map(([k,v])=>[key(k),v.trim()]));
  const values=Object.fromEntries(IMPORT_FIELDS.map(field=>[field,mapping[field] ? raw[mapping[field]!]?.trim()??'' : aliases[field].map(a=>normalized[a]).find(v=>v!==undefined)??''])) as Record<ImportField,string>;
  const identity=values.external_order_ref ? `ref:${values.external_order_ref}`:`row:${index}`;
  const group=groups.get(identity)??{raw:[],values:[],row:index+2};group.raw.push(raw);group.values.push(values);groups.set(identity,group);
 }
 const seen=new Set<string>();
 return [...groups.values()].map(group=>{
  const errors:string[]=[];const warnings:string[]=[];let record:OrderImportRecord|null=null;
  try {
   const first=group.values[0];
   for(const value of group.values)for(const field of ['customer_name','customer_phone','state','delivery_address','delivery_area','payment_type'] as const)if(value[field]!==first[field])throw new Error('Rows sharing an external reference must have the same customer and delivery details.');
   let state=first.state.replace(/\s+state$/i,'').trim();if(/^(abuja|federal capital territory)$/i.test(state))state='FCT';
   state=STATES.find(s=>s.toLowerCase()===state.toLowerCase())??'';if(!state)throw new Error('Select a valid Nigerian state or FCT.');
   const payment=first.payment_type.toLowerCase().replace(/[\s_-]+/g,'');const payment_type=payment==='cashondelivery'?'cod':payment;
   if(payment_type!=='cod'&&payment_type!=='prepaid')throw new Error('Payment type must be COD or prepaid.');
   if(first.external_order_ref.length>120||first.delivery_area.length>120||first.notes.length>500)throw new Error('Reference, area or notes are too long.');
   const order=orderSchema.parse({request_id:'00000000-0000-4000-8000-000000000000',customer:{name:first.customer_name,phone:normalizePhone(first.customer_phone)},items:group.values.map(value=>({description:value.product,quantity:Number(value.quantity),unit_price_kobo:toKobo(value.amount)})),fulfilment:'delivery',address:first.delivery_address,delivery_fee_kobo:0});
   record={external_order_ref:first.external_order_ref,state,area:first.delivery_area,notes:first.notes,payment_type,order};
   warnings.push('No catalogue exists: review item descriptions and unit prices.');
   if(payment_type==='prepaid')warnings.push('Prepaid claim requires payment verification before dispatch.');
   if(!first.external_order_ref)warnings.push('No external reference: deduplication applies only within this batch.');
   const fingerprint=JSON.stringify([order.customer?.phone,order.items,order.address]);if(seen.has(fingerprint))warnings.push('Possible duplicate customer, items and address in this file.');seen.add(fingerprint);
  } catch(error) {
   if(error && typeof error==='object' && 'issues' in error)errors.push('Check customer name, item, quantity, amount and delivery address.');
   else errors.push(error instanceof Error?error.message:'Invalid row.');
  }
  return {row_number:group.row,raw_data:group.raw,normalized_data:record,errors,warnings};
 });
}
export const IMPORT_TEMPLATE = `${IMPORT_FIELDS.join(',')}\nFB-1001,Ada Okafor,08012345678,Sample item,2,3500,Lagos,12 Example Street,Ikeja,COD,Call on arrival\n`;
