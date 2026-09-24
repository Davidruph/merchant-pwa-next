import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicMetadata, siteOrigin } from '../src/lib/seo';

test('SEO supports the Vercel origin and a future custom domain while rejecting invalid origins', () => {
  assert.equal(siteOrigin(''), 'https://merchant-plum.vercel.app');
  assert.equal(siteOrigin('https://kanti.example/'), 'https://kanti.example');
  for (const value of ['http://kanti.example', 'https://user:password@kanti.example', 'https://kanti.example/path', 'https://kanti.example?x=1', 'https://kanti.example/#fragment']) assert.throws(() => siteOrigin(value));
});

test('public metadata uses each page canonical and supplies a full social card', () => {
  const metadata = publicMetadata('/privacy', 'Privacy', 'Our privacy notice');
  assert.equal(metadata.alternates?.canonical, `${siteOrigin()}/privacy`);
  assert.equal(metadata.title, 'Privacy');
  assert.equal(metadata.description, 'Our privacy notice');
  assert.equal(metadata.openGraph?.url, `${siteOrigin()}/privacy`);
  assert.ok(metadata.twitter);
});
