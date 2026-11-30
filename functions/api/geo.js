// GET /api/geo: coarse visitor location from Cloudflare (country, city, timezone). No cookies, nothing stored.
export const onRequestGet = ({ request }) => {
  const cf = request.cf || {};
  return new Response(JSON.stringify({ country: cf.country || '', city: cf.city || '', timezone: cf.timezone || '' }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
};
