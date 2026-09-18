import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANALYTICS_CONSENT_MAX_AGE, parseAnalyticsChoice, publicAnalyticsUrl } from '../src/lib/legal';
test('analytics requires an explicit, current, valid browser choice', () => {
  const now = Date.now();
  for (const raw of [null, '', '{', '{}', JSON.stringify({version:1,allowed:'true',savedAt:now}), JSON.stringify({version:2,allowed:true,savedAt:now}), JSON.stringify({version:1,allowed:true,savedAt:now+1}), JSON.stringify({version:1,allowed:true,savedAt:now-ANALYTICS_CONSENT_MAX_AGE})]) assert.equal(parseAnalyticsChoice(raw,now),null);
  for (const allowed of [true,false]) assert.equal(parseAnalyticsChoice(JSON.stringify({version:1,allowed,savedAt:now}),now)?.allowed,allowed);
});
test('analytics strips public query data and excludes private routes and order tokens', () => {
  assert.equal(publicAnalyticsUrl('https://kanti.example/?email=private@example.com#token'),'https://kanti.example/');
  assert.equal(publicAnalyticsUrl('https://kanti.example/privacy?token=secret'),'https://kanti.example/privacy');
  for (const path of ['/merchant','/merchant/export','/login','/auth/callback','/legal/accept','/o/private-token']) assert.equal(publicAnalyticsUrl(`https://kanti.example${path}`),null);
  assert.equal(publicAnalyticsUrl('invalid'),null);
});
