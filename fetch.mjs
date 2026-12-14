import fs from "node:fs";

const UA = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36",
  "Accept-Language": "id-ID,id;q=0.9",
};
let old = { keywords: [], msn: [] };
try { old = JSON.parse(fs.readFileSync("data.json", "utf8")); } catch {}

const get = async (u, h = {}) => {
  const r = await fetch(u, { headers: { ...UA, ...h } });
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

const WUA = { "User-Agent": "RewardsRunner/1.0 (https://github.com/gazmanyarijan1-maker/Runner)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wget = async (u) => {
  for (let i = 0; i < 3; i++) {
    try { return await get(u, WUA); } catch (e) { if (i === 2) throw e; await sleep(3000); }
  }
};

async function wiki() {
  for (let back = 1; back <= 4; back++) {
    const d = new Date(Date.now() - back * 864e5);
    const p = [d.getUTCFullYear(), String(d.getUTCMonth() + 1).padStart(2, "0"), String(d.getUTCDate()).padStart(2, "0")];
    try {
      const j = JSON.parse(await wget(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/id.wikipedia/all-access/${p.join("/")}`));
      const t = j.items[0].articles
        .map((a) => a.article.replace(/_/g, " "))
        .filter((a) => !a.includes(":") && !/^(Halaman Utama|Main Page)/i.test(a));
      if (t.length) return t.slice(0, 60);
    } catch (e) { console.log("wiki gagal:", e.message); }
  }
  return [];
}

const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

async function msn(keys) {
  const d = new Date(Date.now() + 7 * 36e5);
  const tgl = `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const qs = [
    `ramalan zodiak hari ini ${tgl}`,
    `berita terbaru hari ini ${tgl}`,
    `olahraga ${tgl}`,
    `teknologi ${tgl}`,
    `hiburan selebriti ${tgl}`,
    ...keys.slice(0, 10),
  ];
  const out = [];
  for (const q of qs) {
    const sq = encodeURIComponent("site:msn.com/id-id " + q);
    for (const [name, u] of [
      ["news", `https://www.bing.com/news/search?format=rss&mkt=id-ID&q=${sq}`],
      ["web", `https://www.bing.com/search?format=rss&cc=ID&setlang=id&count=50&q=${sq}`],
    ]) {
      try {
        const x = await get(u);
        const links = [...x.matchAll(/<link>([\s\S]*?)<\/link>/g)].map((m) => {
          let l = dec(m[1]);
          const q2 = l.match(/[?&]url=([^&]+)/);
          if (q2) l = decodeURIComponent(q2[1]);
          const q3 = l.match(/[?&]u=a1([^&]+)/);
          if (q3) { try { l = Buffer.from(q3[1], "base64url").toString(); } catch {} }
          return l;
        });
        const ok = links.filter((l) => /^https?:\/\/(www\.)?msn\.com\/id-id\/.+\/ar-[A-Za-z0-9]+/.test(l));
        console.log(`msn ${name} "${q.slice(0, 30)}": link=${links.length} cocok=${ok.length}` + (links.length > 2 ? ` contoh=${links.slice(2, 5).map((l) => l.slice(0, 70)).join(" | ")}` : ""));
        out.push(...ok.map((l) => l.split("?")[0]));
      } catch (e) { console.log("msn gagal:", e.message); }
    }
  }
  return uniq(out);
}

const t = await trends();
const w = await wiki();
let keywords = uniq([...t, ...w]);
if (keywords.length < 40) keywords = uniq([...keywords, ...(old.keywords || [])]);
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
