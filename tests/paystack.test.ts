import {estimateLocalFees,estimateSharedFees} from '../src/lib/paystack/fees';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {KANTI_FEE_KOBO,validSignature,validCheckoutUrl,matchesPayment,type Checkout} from '../src/lib/paystack/rules';
test('Paystack webhook requires an exact HMAC of the original body',()=>{
 const body='{"event":"charge.success"}',secret='sk_test_example';const signature=createHmac('sha512',secret).update(body).digest('hex');
 assert.equal(validSignature(body,signature,secret),true);assert.equal(validSignature(body+' ',signature,secret),false);assert.equal(validSignature(body,signature,'wrong'),false);assert.equal(validSignature(body,'bad',secret),false);assert.equal(validSignature(body,null,secret),false);
});
test('Paystack checkout redirects cannot leave the approved host',()=>{
 assert.equal(validCheckoutUrl('https://checkout.paystack.com/example'),true);
 for(const url of ['javascript:alert(1)','https://checkout.paystack.com.evil.test','http://checkout.paystack.com/a','https://user:pass@checkout.paystack.com/a'])assert.equal(validCheckoutUrl(url),false);
});
test('payment verification requires matching reference, amount, currency and environment',()=>{
 assert.equal(KANTI_FEE_KOBO,5000);
 const checkout:Checkout={reference:'kanti-reference',mode:'test',amount_kobo:100000,subaccount_code:'ACCT_merchant',email:'buyer@example.com',authorization_url:null,status:'pending'};
 const payment={id:123,reference:checkout.reference,domain:'test',amount:100000,currency:'NGN',fees:1500,status:'success'};
 assert.equal(matchesPayment(payment,checkout),true);
 for(const changed of [{amount:100001},{amount:'100000'},{currency:'USD'},{domain:'live'},{reference:'other'},{status:'failed'},{fees:-1},{fees:99999},{id:null},{id:''},{id:-1}])assert.equal(matchesPayment({...payment,...changed},checkout),false);
});

test('local fee estimate includes the flat-fee threshold and processing cap',()=>{
 assert.deepEqual(estimateLocalFees(300000),{provider:14500,kanti:5000,net:280500});
 assert.equal(estimateLocalFees(249900).provider,3749);
 assert.equal(estimateLocalFees(250000).provider,13750);
 assert.equal(estimateLocalFees(20000000).provider,200000);
});

test('fee sharing grosses up the customer contribution and keeps merchant default unchanged',()=>{
 assert.deepEqual(estimateSharedFees(300000,'merchant'),{customer:0,total:300000,provider:14500,kanti:5000,net:280500});
 assert.deepEqual(estimateSharedFees(300000,'shared'),{customer:9824,total:309824,provider:14647,kanti:5000,net:290177});
 assert.equal(estimateSharedFees(300000,'customer').net,300000);
});
