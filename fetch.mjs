import fs from "node:fs";

const UA = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36",
  "Accept-Language": "id-ID,id;q=0.9",
};
let old = { keywords: [], msn: [] };
try { old = JSON.parse(fs.readFileSync("data.json", "utf8")); } catch {}

const get = async (u) => {
  const r = await fetch(u, { headers: UA });
  if (!r.ok) throw new Error(r.status + " " + u);
  return r.text();
};
const uniq = (a) => [...new Set(a.map((x) => x.trim()).filter(Boolean))];
const dec = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

async function trends() {
  for (const u of [
    "https://trends.google.com/trending/rss?geo=ID",
    "https://trends.google.com/trends/trendingsearches/daily/rss?geo=ID",
  ]) {
    try {
      const x = await get(u);
      const t = [...x.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g)].map((m) => dec(m[1]));
      if (t.length) return t;
    } catch (e) { console.log("trends gagal:", e.message); }
  }
  return [];
}

async function wiki() {
  for (let back = 1; back <= 4; back++) {
    const d = new Date(Date.now() - back * 864e5);
    const p = [d.getUTCFullYear(), String(d.getUTCMonth() + 1).padStart(2, "0"), String(d.getUTCDate()).padStart(2, "0")];
    try {
      const j = JSON.parse(await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/id.wikipedia/all-access/${p.join("/")}`));
      const t = j.items[0].articles
        .map((a) => a.article.replace(/_/g, " "))
        .filter((a) => !a.includes(":") && !/^(Halaman Utama|Main Page)/i.test(a));
      if (t.length) return t.slice(0, 60);
    } catch (e) { console.log("wiki gagal:", e.message); }
  }
  return [];
}

async function msn(keys) {
  const qs = [
    "site:msn.com/id-id berita hari ini",
    "site:msn.com/id-id ramalan zodiak",
    "site:msn.com/id-id teknologi",
    "site:msn.com/id-id olahraga",
    "site:msn.com/id-id hiburan",
    ...keys.slice(0, 8).map((k) => "site:msn.com/id-id " + k),
  ];
  const out = [];
  for (const q of qs) {
    try {
      const x = await get("https://www.bing.com/news/search?format=rss&mkt=id-ID&q=" + encodeURIComponent(q));
      for (const m of x.matchAll(/<link>([\s\S]*?)<\/link>/g)) {
        let u = dec(m[1]);
        const q2 = u.match(/[?&]url=([^&]+)/);
        if (q2) u = decodeURIComponent(q2[1]);
        if (/^https?:\/\/(www\.)?msn\.com\/id-id\/.+\/ar-[A-Za-z0-9]+/.test(u)) out.push(u.split("?")[0]);
      }
    } catch (e) { console.log("msn gagal:", e.message); }
  }
  return uniq(out);
}

const t = await trends();
const w = await wiki();
let keywords = uniq([...t, ...w]);
if (!keywords.length) keywords = old.keywords || [];
let m = await msn(keywords);
if (!m.length) m = old.msn || [];

console.log(`trends=${t.length} wiki=${w.length} keywords=${keywords.length} msn=${m.length}`);
if (!keywords.length && !m.length) {
  console.error("Semua sumber gagal");
  process.exit(1);
}
fs.writeFileSync("data.json", JSON.stringify({
  updated: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
  keywords: keywords.slice(0, 120),
  msn: m.slice(0, 40),
}, null, 1));
