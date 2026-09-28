import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicMetadata, siteOrigin, socialImage } from '../src/lib/seo';

test('SEO defaults to the production domain and supports a future domain while rejecting invalid origins', () => {
  assert.equal(siteOrigin(''), 'https://getkanti.com');
  assert.equal(siteOrigin('https://kanti.example/'), 'https://kanti.example');
  for (const value of ['http://kanti.example', 'https://user:password@kanti.example', 'https://kanti.example/path', 'https://kanti.example?x=1', 'https://kanti.example/#fragment']) assert.throws(() => siteOrigin(value));
});

test('public metadata uses each page canonical and supplies a full social card', () => {
  const metadata = publicMetadata('/privacy', 'Privacy', 'Our privacy notice');
  assert.equal(metadata.alternates?.canonical, `${siteOrigin()}/privacy`);
  assert.equal(metadata.title, 'Privacy');
  assert.equal(metadata.description, 'Our privacy notice');
  assert.equal(metadata.openGraph?.url, `${siteOrigin()}/privacy`);
  assert.deepEqual(metadata.openGraph?.images, [{ ...socialImage, url: `${siteOrigin()}${socialImage.url}` }]);
  assert.deepEqual(metadata.twitter?.images, [`${siteOrigin()}${socialImage.url}`]);
});
