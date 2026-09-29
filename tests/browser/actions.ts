// UI transport doubles only. Real PostgreSQL/RLS rules are exercised separately.
import {read,write,actor} from './state';
import type {Customer,OrderItem} from '../../src/lib/domain/types';
export type ActionResult={ok:boolean;error?:string;fields?:Record<string,string>;id?:string};
export async function mutate(kind:string,input:unknown):Promise<ActionResult>{
 const value=input as {description:string;amount_kobo?:number;due_on?:string;status:import('../../src/lib/domain/types').OrderStatus;method:'bank_transfer'|'cash';name:string;phone:string;id:string;customer_id:string;customer:Customer;items:{id?:string;description:string;image_path?:string;quantity:number;unit_price_kobo:number}[];fulfilment:'pickup'|'delivery';address:string;delivery_fee_kobo:number;email:string;role:string};const data=read();let id=value.id??crypto.randomUUID();
 await new Promise(resolve=>setTimeout(resolve,20));
 if(kind==='customer'){const existing=data.customers.find(customer=>customer.id===value.id);if(existing)Object.assign(existing,{name:value.name,phone:value.phone});else data.customers.push({id,name:value.name,phone:value.phone,orderCount:0,totalSpent:0});}
 if(kind==='order'||kind==='editOrder'){
  let customer=data.customers.find(customer=>customer.id===value.customer_id);if(!customer){customer={...value.customer,id:crypto.randomUUID(),orderCount:0,totalSpent:0};data.customers.push(customer);}
  const items:OrderItem[]=value.items.map(item=>({id:item.id??crypto.randomUUID(),description:item.description,imagePath:item.image_path,quantity:item.quantity,unitPrice:item.unit_price_kobo}));const subtotal=items.reduce((sum,item)=>sum+item.quantity*item.unitPrice,0);
  const existing=data.orders.find(order=>order.id===value.id);
  if(existing)Object.assign(existing,{customer,items,subtotal,total:subtotal+value.delivery_fee_kobo,deliveryFee:value.delivery_fee_kobo,fulfilment:value.fulfilment,address:value.address,revision:existing.revision+1});
  else data.orders.push({id,number:'ORD-0001',customer,items,subtotal,total:subtotal+value.delivery_fee_kobo,deliveryFee:value.delivery_fee_kobo,fulfilment:value.fulfilment,address:value.address,revision:1,status:'awaiting_payment',paymentStatus:'unpaid',simulated:false,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),history:[]});
 }
 if(kind==='openingDebt'){
  let customer=data.customers.find(c=>c.id===value.customer_id);if(!customer){customer={...value.customer,id:crypto.randomUUID(),orderCount:0,totalSpent:0};data.customers.push(customer);}
  const amount=value.amount_kobo!;data.orders.push({id,number:'ORD-0001',customer,items:[{description:value.description,quantity:1,unitPrice:amount}],subtotal:amount,total:amount,deliveryFee:0,fulfilment:'pickup',openingDebt:true,creditAllowed:true,dueOn:value.due_on,received:0,revision:1,status:'delivered',paymentStatus:'unpaid',simulated:false,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),history:[]});
 }
 if(kind==='manualPayment'){const order=data.orders.find(o=>o.id===value.id);if(order){order.received=(order.received??0)+(value.amount_kobo??order.total);Object.assign(order,{revision:order.revision+1,paymentMethod:value.method,paymentStatus:order.received>=order.total?'paid':'partial',status:order.received>=order.total&&order.status==='awaiting_payment'?'processing':order.status,paidAt:new Date().toISOString()});}}
 if(kind==='credit'){const order=data.orders.find(o=>o.id===value.id);if(order)Object.assign(order,{creditAllowed:true,dueOn:value.due_on,revision:order.revision+1,status:order.status==='awaiting_payment'?'processing':order.status});}
 if(kind==='status'){const order=data.orders.find(o=>o.id===value.id);if(order)order.status=value.status;}
 if(kind==='invitation')data.invitations.push({id,email:value.email,name:value.name,role:value.role,expires_at:new Date(Date.now()+86400000).toISOString()});
 if(kind==='memberName')data.members[0].name=value.name;
 if(kind==='share')id=crypto.randomUUID();
 data.audit.unshift({id:crypto.randomUUID(),actor_id:actor,actor_name:'David',action:kind==='receipt'?'generated_receipt':kind==='editOrder'?'updated':'created',resource:kind==='customer'?'customers':'orders',resource_id:id,order_id:['order','editOrder','receipt'].includes(kind)?id:null,metadata:{},created_at:new Date().toISOString()});write(data);return {ok:true,id};
}
export async function signOut(){return {ok:true};}
export async function acceptInvitation(){return {ok:true};}
export async function switchBusiness(){return {ok:true};}
