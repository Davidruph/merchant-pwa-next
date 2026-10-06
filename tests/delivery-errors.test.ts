import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deliveryError} from '../src/lib/fulfilment/delivery-errors';

test('delivery payment and assignment failures provide distinct recovery instructions', () => {
  const payment = deliveryError({code:'P0001',message:'Operations must approve credit or verify payment before dispatch'});
  assert.match(payment, /cash on delivery/);
  assert.match(payment, /verify payment/);
  assert.match(payment, /Fulfilment → Dispatch/);
  assert.match(deliveryError({code:'P0001',message:'Delivery changed; refresh'}), /changed or was cancelled/);
  assert.match(deliveryError({code:'P0001',message:'Unauthorized'}), /no longer have access/);
});

test('unexpected database details are never included in rider feedback', () => {
  for (const code of ['P0001','23505','42501',undefined]) {
    assert.doesNotMatch(deliveryError({code,message:'internal_table secret detail'}), /internal_table|secret/);
  }
  assert.match(deliveryError({code:'42501',message:'Unauthorized'}), /Could not save/);
});
