#!/usr/bin/env node
// Tell Bing (and other IndexNow engines) that pages changed.
// Usage: node scripts/indexnow.mjs /tools/x /guides/y   (paths or full URLs)
//        node scripts/indexnow.mjs --sitemap              (every URL in the live sitemap)
// The key file is public/<KEY>.txt, served at https://memberbook.in/<KEY>.txt.
const KEY = "c96d5498c1cc88d6cd98845279bbde32";
const HOST = "memberbook.in";
const args = process.argv.slice(2);
let urls = [];
if (args.includes("--sitemap")) {
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
} else {
  urls = args.map((a) => (a.startsWith("http") ? a : `https://${HOST}${a.startsWith("/") ? a : "/" + a}`));
}
urls = [...new Set(urls)].filter((u) => new URL(u).hostname === HOST);
if (!urls.length) {
  console.error("No URLs. Pass paths, full URLs or --sitemap.");
  process.exit(1);
}
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls.slice(0, 10000) }),
});
console.log(`IndexNow: ${res.status} for ${urls.length} URL(s)`);
if (res.status >= 400) {
  console.error(await res.text());
  process.exit(1);
}
