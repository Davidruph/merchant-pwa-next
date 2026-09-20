import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemSchema, editOrderSchema, customerSchema, invitationSchema, accountNumberSchema, businessSchema, emailSchema, otpSchema, orderSchema, expenseSchema, toKobo, pageNumber } from '../src/lib/domain/schemas';
const id='00000000-0000-4000-8000-000000000001';
const order={request_id:id,customer_id:id,items:[{description:'Item',quantity:2,unit_price_kobo:12345}],fulfilment:'pickup',address:'',delivery_fee_kobo:0};
test('money conversion retains exact kobo and rejects invalid precision',()=>{
 assert.equal(toKobo('123.45'),12345);assert.equal(toKobo('0.01'),1);assert.equal(toKobo('100'),10000);
 for(const value of ['-1','NaN','1e6','12.345','Infinity'])assert.throws(()=>toKobo(value));
});
test('order validation rejects client totals, invalid quantities, incomplete delivery and excessive totals',()=>{
 assert.equal(orderSchema.parse({...order,total_kobo:1}).items[0].unit_price_kobo,12345);
 assert.equal('total_kobo' in orderSchema.parse({...order,total_kobo:1}),false);
 assert.equal(orderSchema.safeParse({...order,items:[{description:'x',quantity:0.5,unit_price_kobo:1}]}).success,false);
 assert.equal(orderSchema.safeParse({...order,fulfilment:'delivery'}).success,false);
 assert.equal(orderSchema.safeParse({...order,delivery_fee_kobo:100}).success,false);
 assert.equal(orderSchema.safeParse({...order,items:[{description:'x',quantity:10000,unit_price_kobo:2000000000}]}).success,false);
});
test('authentication normalization and input boundaries',()=>{
 assert.equal(emailSchema.parse(' OWNER@EXAMPLE.COM '),'owner@example.com');
 assert.equal(otpSchema.safeParse('123456').success,true);assert.equal(otpSchema.safeParse('00000000').success,true);
 assert.equal(otpSchema.safeParse('12ab56').success,false);
 assert.equal(expenseSchema.safeParse({request_id:id,description:'Supplies',category:'Stock',amount_kobo:-5,spent_on:'2026-09-17'}).success,false);
 assert.equal(pageNumber('2'),2);for(const value of ['NaN','0','-1','1.5','999999999999'])assert.equal(pageNumber(value),1);
});

test('business account numbers are optional text and retain leading zeroes',()=>{
 assert.equal(accountNumberSchema.parse('0012345678'),'0012345678');
 assert.equal(accountNumberSchema.parse(''),'');
 for(const value of ['123','12345678901','abcdefghij','1e12345678'])assert.equal(accountNumberSchema.safeParse(value).success,false);
 assert.equal(businessSchema.safeParse({name:'Store',phone:'+2348012345678',sells:'Products'}).success,true);
});

test('items accept names, photos or both and edits require an existing revision',()=>{
 const image=`${id}/${id}/${id}.webp`;
 for(const identity of [{description:'Item'},{image_path:image},{description:'Item',image_path:image}])assert.equal(itemSchema.safeParse({...identity,quantity:1,unit_price_kobo:100}).success,true);
 assert.equal(itemSchema.safeParse({description:' ',quantity:1,unit_price_kobo:100}).success,false);
 assert.equal(itemSchema.safeParse({image_path:'https://other.example/image.svg',quantity:1,unit_price_kobo:100}).success,false);
 assert.equal(editOrderSchema.safeParse({...order,id,expected_revision:1}).success,true);
 assert.equal(editOrderSchema.safeParse({...order,id}).success,false);
 assert.equal(customerSchema.parse({name:'Contact',phone:'\u200e+234 801 234 5678\u200f'}).phone,'+234 801 234 5678');
 assert.equal(invitationSchema.safeParse({email:'test@example.com',role:'staff'}).success,false);
 assert.equal(invitationSchema.safeParse({name:'Sarah',email:'test@example.com',role:'staff'}).success,true);
});
