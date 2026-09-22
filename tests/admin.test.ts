import {sameOrigin} from '../src/lib/request-origin';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeEvidence} from '../src/lib/admin/evidence';
test('provider observations do not label missing, partial or unrelated evidence as zero refunds',()=>{
 assert.deepEqual(summarizeEvidence([],'12','refund'),{count:0,amount:0});
 assert.equal(summarizeEvidence(null,'12','refund'),null);
 assert.equal(summarizeEvidence(Array(100).fill({}),'12','refund'),null);
 assert.equal(summarizeEvidence([{transaction:13,amount:100,status:'processed',currency:'NGN'}],'12','refund'),null);
 assert.equal(summarizeEvidence([{transaction:12,amount:100,status:'processed',currency:'USD'}],'12','refund'),null);
 assert.deepEqual(summarizeEvidence([{transaction:{id:12},amount:100,status:'processed',currency:'NGN'},{transaction:12,amount:200,status:'pending',currency:'NGN'}],'12','refund'),{count:2,amount:100});
 assert.deepEqual(summarizeEvidence([{transaction:{id:12},status:'resolved'}],'12','dispute'),{count:1,amount:0});
});

test('origin checks use the incoming Host and reject cross-site, missing and forwarded origins',()=>{
 const request=(origin:string,host='127.0.0.1:3211')=>new Request('http://localhost:3211/api/admin/check',{headers:{origin,host,'x-forwarded-host':'evil.example'}});
 assert.equal(sameOrigin(request('http://127.0.0.1:3211')),true);
 for(const origin of ['https://evil.example','http://localhost:3211','null',''])assert.equal(sameOrigin(request(origin)),false);
 assert.equal(sameOrigin(request('http://127.0.0.1:3211','user@127.0.0.1:3211')),false);
});
