import {test} from 'node:test';
import assert from 'node:assert/strict';
import {merchantUrl,backDestination,workspaceRoute} from '../src/lib/navigation';
test('clean routes keep only meaningful search and filter state',()=>{
 assert.equal(merchantUrl('orders',{q:'bags & shoes',page:2,view:'orders',status:'all',noise:'discard'}),'/orders?q=bags+%26+shoes&page=2');
 assert.equal(merchantUrl('order-detail',{id:'one'}),'/orders/one');
 assert.equal(merchantUrl('home'),'/dashboard');
 assert.equal(merchantUrl('customers',{page:1,q:''}),'/customers');
 for(const view of ['guide','home','orders','customers','more','new-order-customer','new-order-items','new-order-fulfilment','settings-team','analytics','notifications'])assert.equal(workspaceRoute(merchantUrl(view).slice(1).split('/'))?.view,view);
 assert.deepEqual(workspaceRoute(['orders','one','edit']),{view:'order-edit',id:'one'});
 assert.equal(workspaceRoute(['orders','one','unknown']),null);
});
test('explicit app back destinations cannot cycle through payment or wizard history',()=>{
 assert.equal(backDestination('order-request-payment','one'),'/orders/one');
 assert.equal(backDestination('order-detail','one'),'/orders');
 assert.equal(backDestination('receipt','one'),'/orders/one');
 assert.equal(backDestination('new-order-fulfilment'),'/orders/new/items');
 assert.equal(backDestination('customer-detail'),'/customers');
});
import {navigationIntent,observeWorkspaceUrl,previousWorkspaceUrl,canReturnTo} from '../src/lib/workspace-history';
test('child screens replace the order entry and preserve the list as the real back destination',()=>{
 observeWorkspaceUrl('/orders?q=bag');observeWorkspaceUrl('/orders/one');
 navigationIntent('replace');observeWorkspaceUrl('/orders/one/payment');
 navigationIntent('replace');observeWorkspaceUrl('/orders/one');
 assert.equal(previousWorkspaceUrl(),'/orders?q=bag');
 assert.equal(canReturnTo(previousWorkspaceUrl(),'/orders','order-detail'),true);
 assert.equal(canReturnTo('/orders/one/payment','/orders','order-detail'),false);
 assert.equal(canReturnTo(undefined,'/orders','order-detail'),false);
 navigationIntent('pop');observeWorkspaceUrl('/orders?q=bag');assert.equal(previousWorkspaceUrl(),undefined);
});

test('money owed links preserve customer selection and payment intent',()=>{
 assert.equal(merchantUrl('debts'),'/money-owed');
 assert.equal(merchantUrl('new-debt',{customer:'one'}),'/money-owed/new?customer=one');
 assert.deepEqual(workspaceRoute(['money-owed','new']),{view:'new-debt'});
 assert.deepEqual(workspaceRoute(['money-owed','one']),{view:'customer-debts',id:'one'});
 assert.equal(merchantUrl('order-request-payment',{id:'two',mode:'record'}),'/orders/two/payment?mode=record');
 assert.equal(backDestination('customer-debts'),'/money-owed');
 assert.equal(canReturnTo('/money-owed/one','/orders','order-detail'),true);
});
