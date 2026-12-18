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
      if (t.length) return t.slice(0, 100);
    } catch (e) { console.log("wiki gagal:", e.message); }
  }
  return [];
}

const MUA = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
  "Accept-Language": "id-ID,id;q=0.9",
  Accept: "text/html,application/xhtml+xml",
};
const MSNRE = /https?:\/\/(?:www\.)?msn\.com\/id-id\/[^"'<>\s\\&]+?\/ar-[A-Za-z0-9]+(?:\?[^"'<>\s\\]*)?/g;

const BAD = /bing|microsoft|cookie|privasi|masuk|login|iklan|cari berita|lihat semua|lihat lainnya|berita terkait|selengkapnya|bagikan|ikuti kami|berita dan informasi|terkini dan terbaru|berita terkini|silakan gunakan|tombol panah|detikcom|viva\.co\.id/i;
const EN = /\b(the|and|to|of|in|for|amid|with|is|are|killed|confirms|your|will|show)\b/i;
const ID = /\b(yang|di|dan|untuk|dengan|ini|itu|dari|ke|pada|akan|jadi|hari|jelang|usai|soal|tak|tidak|bakal|setelah|saat|oleh|atau|ada|bisa|cek|terbaru|harga|jadwal|berita|kasus|polisi|presiden|kata|buat|sudah|belum|lebih|semua|para|antara|karena|hingga|ramalan|tewas|resmi|naik|turun)\b/i;
function titles(h) {
  const out = [];
  for (const re of [/class="title"[^>]*>([^<]{15,170})</g, /<h2[^>]*>\s*(?:<a[^>]*>)?\s*([^<]{15,170})</g, /\btitle="([^"]{20,170})"/g, /aria-label="([^"]{20,170})"/g]) {
    for (const m of h.matchAll(re)) out.push(dec(m[1]).replace(/\s+/g, " ").trim());
  }
  return uniq(out).filter((t) => t.split(" ").length >= 4 && !BAD.test(t) && !EN.test(t) && ID.test(t) && !t.includes(" | ") && !/search suggestions|enter your search/i.test(t));
}

async function bingTrending() {
  const urls = [
    ["newshome", "https://www.bing.com/news?cc=id&setmkt=id-ID&setlang=id"],
    ["newssearch", "https://www.bing.com/news/search?q=berita+hari+ini&setmkt=id-ID"],
    ["newstrending", "https://www.bing.com/news/search?q=trending+hari+ini&setmkt=id-ID"],
    ["olahraga", "https://www.bing.com/news/search?q=olahraga+hari+ini&setmkt=id-ID"],
    ["ekonomi", "https://www.bing.com/news/search?q=ekonomi+bisnis&setmkt=id-ID"],
    ["teknologi", "https://www.bing.com/news/search?q=teknologi+terbaru&setmkt=id-ID"],
    ["hiburan", "https://www.bing.com/news/search?q=hiburan+selebriti&setmkt=id-ID"],
    ["kesehatan", "https://www.bing.com/news/search?q=kesehatan&setmkt=id-ID"],
    ["otomotif", "https://www.bing.com/news/search?q=otomotif&setmkt=id-ID"],
    ["nasional", "https://www.bing.com/news/search?q=politik+nasional&setmkt=id-ID"],
    ["internasional", "https://www.bing.com/news/search?q=dunia+internasional&setmkt=id-ID"],
  ];
  let all = [];
  for (const [name, u] of urls) {
    try {
      const h = await get(u, MUA);
      const t = titles(h);
      console.log(`bingtrend ${name}: byte=${h.length} judul=${t.length}` + (t[0] ? ` contoh=${t.slice(0, 2).map((x) => x.slice(0, 60)).join(" | ")}` : ""));
      all = all.concat(t);
    } catch (e) { console.log("bingtrend gagal:", name, e.message); }
    await sleep(700);
  }
  return uniq(all).slice(0, 80);
}

const TITLES = [];
async function msn(keys) {
  const extra = ["ramalan zodiak hari ini", "harga emas hari ini", "jadwal pertandingan hari ini", "berita terbaru hari ini", "gosip artis hari ini", "berita teknologi terbaru", "tips kesehatan", "berita olahraga terkini", "harga bbm dan sembako", "info cuaca hari ini", "berita ekonomi terbaru"];
  const qs = [...extra, ...keys.slice(0, 40)];
  const found = new Map();
  for (const k of qs) {
    if ([...found.values()].filter((l) => l.includes("ocid=")).length >= 40) break;
    const q = encodeURIComponent(k);
    const q2 = encodeURIComponent(k + " msn");
    for (const [name, u] of [
      ["news", `https://www.bing.com/news/search?q=${q}&setmkt=id-ID`],
      ["news+msn", `https://www.bing.com/news/search?q=${q2}&setmkt=id-ID`],
      ["web+msn", `https://www.bing.com/search?q=${q2}&setlang=id&cc=ID`],
    ]) {
      try {
        let h = await get(u, MUA);
        h = dec(h);
        try { h = decodeURIComponent(h.replace(/%(?![0-9a-fA-F]{2})/g, "%25")); } catch {}
        TITLES.push(...titles(h));
        const ok = [...h.matchAll(MSNRE)].map((m) => (m[0].length > 220 ? m[0].split("?")[0] : m[0]));
        ok.forEach((l) => { const bs = l.split("?")[0]; if (!found.has(bs) || l.length > found.get(bs).length) found.set(bs, l); });
        console.log(`msn ${name} "${k.slice(0, 26)}": cocok=${new Set(ok.map((l) => l.split("?")[0])).size} total=${found.size}` + (ok[0] ? ` ekor=${ok[0].slice(-50)}` : ""));
      } catch (e) { console.log("msn gagal:", e.message); }
      await sleep(700);
    }
  }
  return [...found.values()].filter((l) => l.includes("ocid="));
}

const ADULT = /porno|xnxx|xvideos|bokep|\bsex|seks|telanjang|bugil|slot|togel|\btoto\b|judi|kasino|casino|poker|taruhan|betting|singapore pools|lotre|lottery/i;
const clean = (s) => s.replace(/[\u200b-\u200d\ufeff]/g, "").trim();
const okKw = (k) => k.length >= 3 && !/…|\.\.\./.test(k) && !ADULT.test(k) && !/^situs$/i.test(k);
const fin = (a) => uniq(a.map(clean)).filter(okKw);
const bt = fin(await bingTrending());
const t = fin(await trends());
const w = fin(await wiki());
const today = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const prev = new Set(old.date === today ? old.prev || [] : old.keywords || []);
const isNew = (k) => !prev.has(k);
const base = uniq([...t, ...bt, ...w.slice(0, 25)]);
let m = await msn(base);
const pool = fin([...base, ...TITLES]);
let keywords = pool.filter(isNew);
const filler = [...w.slice(25).filter(isNew), ...pool.filter((x) => !isNew(x))];
for (const k of filler) {
  if (keywords.length >= 100) break;
  if (!keywords.includes(k)) keywords.push(k);
}
if (keywords.length < 15) keywords = uniq([...keywords, ...(old.keywords || [])]);
if (!m.length) m = old.msn || [];

console.log(`bingtrend=${bt.length} trends=${t.length} wiki=${w.length} judulmsn=${TITLES.length} keywords=${keywords.length} msn=${m.length}`);
if (!keywords.length && !m.length) {
  console.error("Semua sumber gagal");
  process.exit(1);
}
fs.writeFileSync("data.json", JSON.stringify({
  updated: new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 16).replace("T", " ") + " WIB",
  date: today,
  keywords: keywords.slice(0, 150),
  prev: [...prev].slice(0, 300),
  msn: m.slice(0, 60),
}, null, 1));
