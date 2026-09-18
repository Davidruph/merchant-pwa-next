import { test } from 'node:test';
import assert from 'node:assert/strict';
import { merchantUrl, backDestination, recordVisit } from '../src/lib/navigation';
test('navigation keeps URL state encoded and direct-entry back fallbacks inside the app',()=>{
 assert.equal(merchantUrl('orders',{q:'bags & shoes',page:2}),'/merchant?view=orders&q=bags+%26+shoes&page=2');
 assert.equal(backDestination('customer-detail'),'/merchant?view=customers');
 assert.equal(backDestination('order-detail'),'/merchant?view=orders');
 assert.equal(backDestination('order-request-payment','an-id'),'/merchant?view=order-detail&id=an-id');
 assert.equal(backDestination('order-request-payment'),'/merchant?view=orders');
 assert.equal(backDestination('new-order-fulfilment'),'/merchant?view=new-order-items');
 assert.equal(backDestination('analytics'),'/merchant?view=more');
});

test('back tracking distinguishes repeat visits from browser history traversal',()=>{
 const first=recordVisit([],'view=orders&q=bags&page=2',false);
 const detail=recordVisit(first,'view=order-detail&id=one',false);
 const repeat=recordVisit(detail,'view=orders&q=bags&page=2',false);
 assert.equal(repeat.length,3);
 assert.deepEqual(recordVisit(repeat,'view=order-detail&id=one',true),detail);
 assert.deepEqual(recordVisit(detail,'view=orders&q=bags&page=2',true),first);
 assert.deepEqual(recordVisit(first,first[0],false),first);
 assert.deepEqual(recordVisit(detail,'view=home',true),['view=home']);
 assert.equal(recordVisit(Array.from({length:50},(_,i)=>String(i)),'next',false).length,50);
});
