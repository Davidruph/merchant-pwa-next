# Search setup

The canonical public origin defaults to https://merchant-plum.vercel.app. A custom
domain is not required. `SITE_URL` can override the origin when moving domains;
it must be an HTTPS origin without a path. Redeploy after changing it. Keep payment
`APP_URL` and Supabase auth redirect settings separately aligned with the new domain.

The homepage, terms and privacy pages have their own canonical metadata and appear
in `/sitemap.xml`. `/robots.txt` is a dedicated text route. Private and login pages
inherit `noindex`; public pages opt in. Vercel preview deployments disallow crawling,
emit noindex on public pages and have an empty sitemap. The social card is generated
at `/social-image`. No analytics consent changes are required.

After deploying:
1. Add a URL-prefix property for `https://merchant-plum.vercel.app/` in Google Search Console.
2. Choose HTML-tag verification. Set `GOOGLE_SITE_VERIFICATION` in Vercel to only the
   tag’s content value, redeploy, then click Verify in Search Console.
3. Submit `https://merchant-plum.vercel.app/sitemap.xml` and inspect the homepage URL.
4. Request indexing. Google determines whether and when pages appear and rank.

When moving to a dedicated domain, update `SITE_URL`, redirect the old origin to the
new one, and verify the new Search Console property. Sitemap entries omit artificial
last-modified dates. Merchant records, order links and payment pages are never included.
