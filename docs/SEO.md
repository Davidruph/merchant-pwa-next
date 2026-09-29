# Search setup

The canonical public origin is https://getkanti.com. Set `SITE_URL=https://getkanti.com`
in Vercel production settings. `SITE_URL` can override the origin when moving domains;
it must be an HTTPS origin without a path. Redeploy after changing it. Keep payment
`APP_URL` and Supabase auth redirect settings separately aligned with the new domain.

The homepage, terms and privacy pages have their own canonical metadata and appear
in `/sitemap.xml`. `/robots.txt` is a dedicated text route. Private and login pages
inherit `noindex`; public pages opt in. Vercel preview deployments disallow crawling,
emit noindex on public pages and have an empty sitemap. The social card uses
`public/og-image.png`. After replacing it, update the `socialImage` URL version in
`src/lib/seo.ts` (use the first 12 characters of the file's SHA-256 hash), update its
width and height if needed, and redeploy. The old `/social-image` endpoint also serves
this file. Sharing services may retain previously fetched previews until they refresh
that page's metadata. No analytics consent changes are required.

After deploying:
1. Add a URL-prefix property for `https://getkanti.com/` in Google Search Console.
2. Choose HTML-tag verification. Set `GOOGLE_SITE_VERIFICATION` in Vercel to only the
   tag’s content value, redeploy, then click Verify in Search Console.
3. Submit `https://getkanti.com/sitemap.xml` and inspect the homepage URL.
4. Request indexing. Google determines whether and when pages appear and rank.

When moving to a dedicated domain, update `SITE_URL`, redirect the old origin to the
new one, and verify the new Search Console property. Sitemap entries omit artificial
last-modified dates. Merchant records, order links and payment pages are never included.


## Custom-domain deployment checklist

- Set production `SITE_URL` and `APP_URL` to `https://getkanti.com` before redeploying.
- Keep getkanti.com as the primary Vercel domain; redirect alternate/previous domains
  to it in Vercel so existing links keep working without creating duplicate sites.
- Update Supabase Site URL and production OAuth redirects to this domain.
- Set Paystack webhook URL to `https://getkanti.com/api/paystack/webhook` and callback
  URL to `https://getkanti.com/pay/return`.
- Verify this domain in Google Search Console and submit its sitemap.

Analytics consent is stored per browser and origin. A visitor’s choice on another
hostname cannot be read on getkanti.com, so visitors are asked again on the new domain.
