// Source of the Cloudflare Worker "holygrawlix-temp", which serves holygrawlix.com from this repo's main branch.
// Reference copy only: deploy changes in the Cloudflare dashboard or API. Last deployed Dec 18, 2026.
const REPO = 'https://raw.githubusercontent.com/dnanni-dev/grawlix-games-site/main';
const TYPES = { html: 'text/html; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', xml: 'application/xml; charset=utf-8' };
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const previewBot = /facebookexternalhit|Facebot/i.test(req.headers.get('user-agent') || '');
    // TEST (Nov 17): serve www directly to Facebook's crawler, with www as the canonical URL, to check Facebook's cached robots.txt verdict for the apex.
    if (url.hostname === 'www.holygrawlix.com' && !previewBot) return Response.redirect('https://holygrawlix.com' + url.pathname, 301);
    // Facebook cached a robots.txt block for holygrawlix.com (Nov 16). Send its crawler to www, which it reads fine.
    if (url.hostname === 'holygrawlix.com' && previewBot && url.pathname !== '/robots.txt') return Response.redirect('https://www.holygrawlix.com' + url.pathname + url.search, 301);
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/index.html';
    if (p === '/favicon.ico') p = '/brand/icons/favicon-32.png';
    if (p === '/robots.txt') return new Response('User-agent: facebookexternalhit\nAllow: /\n\nUser-agent: Facebot\nAllow: /\n\nUser-agent: meta-externalagent\nAllow: /\n\nUser-agent: *\nAllow: /\n\nSitemap: https://holygrawlix.com/sitemap.xml\n', { headers: { 'content-type': 'text/plain' } });
    if (!(p === '/index.html' || p === '/sitemap.xml' || p === '/og-image.png' || p.startsWith('/brand/logo/') || p.startsWith('/brand/icons/') || p.startsWith('/brand/social/')) || p.includes('..')) return Response.redirect('https://holygrawlix.com/', 302);
    const ext = p.split('.').pop().toLowerCase();
    const headers = { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'public, max-age=300' };
    // Launched Dec 18, 2026: open to search engines, so no robots header is sent.
    const staleKey = new Request('https://holygrawlix.com/__last-good' + p);
    try {
      const r = await fetch(REPO + encodeURI(p), { cf: { cacheTtl: 300, cacheEverything: true } });
      if (r.ok) {
        const body = await r.arrayBuffer();
        ctx.waitUntil(caches.default.put(staleKey, new Response(body, { headers: { ...headers, 'cache-control': 'public, max-age=2592000' } })));
        if (url.hostname === 'www.holygrawlix.com' && ext === 'html') { const t = new TextDecoder().decode(body).split('https://holygrawlix.com/').join('https://www.holygrawlix.com/'); return new Response(t, { headers }); }
        return new Response(body, { headers });
      }
      if (r.status === 404) return new Response('Not found', { status: 404 });
    } catch (e) {}
    const stale = await caches.default.match(staleKey);
    if (stale) return new Response(stale.body, { headers });
    return new Response('Temporarily unavailable', { status: 503 });
  }
};
