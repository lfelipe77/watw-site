# SEO audit checklist (reuse on every new site)

On-page
1. Title tag with brand plus main keyword, under about 60 characters.
2. Meta description written to attract clicks, under about 160 characters.
3. One H1, logical headings, `lang` attribute set, alt text on every image.
4. Canonical tag on every page, and hreflang if the site has more than one language.
5. Key content (products, services, prices) is in the HTML itself, not only loaded by JavaScript.

Social sharing
6. Open Graph tags (og:title, og:description, og:image, og:url, og:type) and Twitter card tags.
7. A 1200x630 share image.

Icons
8. Favicon (ico, 16 and 32 px), Apple touch icon, 192 and 512 px icons, and a web manifest.

Structured data (JSON-LD)
9. The right type for the business (LocalBusiness or a subtype), WebSite, and Product or Menu items with prices.
10. Real address, phone and opening hours.

Crawling and indexing
11. robots.txt that allows crawling and points to the sitemap.
12. sitemap.xml listing every public page.
13. One preferred domain: www redirects to the root (or the reverse) with a 301, and HTTP redirects to HTTPS.

Google setup
14. Search Console Domain property, verified by a DNS TXT record.
15. Sitemap submitted and the home page's indexing requested.
16. Google Business Profile, for any business with a physical location.

Performance and delivery
17. HTTPS, fast hosting, compressed images, and a good PageSpeed Insights mobile score.

Tools: https://developers.facebook.com/tools/debug/ (share preview), https://search.google.com/test/rich-results (structured data), https://pagespeed.web.dev (speed), Search Console Pages and Sitemaps reports (indexing).

WATW notes: no physical location, so skip 10 and 16 (no LocalBusiness; Organization + WebSite only). watw.me must only redirect to the main site, never serve duplicate content.
