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

const MUA = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
  "Accept-Language": "id-ID,id;q=0.9",
  Accept: "text/html,application/xhtml+xml",
};
const MSNRE = /https?:\/\/(?:www\.)?msn\.com\/id-id\/[^"'<>\s\\&]+?\/ar-[A-Za-z0-9]+/g;

async function bingTrending() {
  try {
    const x = await get("https://www.bing.com/AS/Suggestions?pt=page.home&mkt=id-ID&qry=&cp=0&csr=1&cvid=" + Date.now(), MUA);
    const t = [...x.matchAll(/<span class="sa_tm_text">([\s\S]*?)<\/span>/g)].map((m) => dec(m[1]).replace(/<[^>]+>/g, ""));
    console.log(`bingtrend: panjang=${x.length} item=${t.length}` + (t.length ? "" : ` awal=${x.slice(0, 120).replace(/\s+/g, " ")}`));
    return t;
  } catch (e) { console.log("bingtrend gagal:", e.message); return []; }
}

async function msn(keys) {
  const extra = ["ramalan zodiak hari ini", "harga emas hari ini", "jadwal pertandingan hari ini", "berita terbaru hari ini", "gosip artis hari ini", "berita teknologi terbaru", "tips kesehatan"];
  const qs = [...extra, ...keys.slice(0, 24)];
  const found = new Set();
  for (const k of qs) {
    if (found.size >= 30) break;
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
        const ok = uniq([...h.matchAll(MSNRE)].map((m) => m[0].split("?")[0]));
        ok.forEach((l) => found.add(l));
        console.log(`msn ${name} "${k.slice(0, 26)}": cocok=${ok.length} total=${found.size}`);
      } catch (e) { console.log("msn gagal:", e.message); }
      await sleep(700);
    }
  }
  return [...found];
}

const bt = await bingTrending();
const t = await trends();
const w = await wiki();
let keywords = uniq([...bt, ...t, ...w]);
if (keywords.length < 40) keywords = uniq([...keywords, ...(old.keywords || [])]);
let m = await msn(keywords);
if (!m.length) m = old.msn || [];

console.log(`bingtrend=${bt.length} trends=${t.length} wiki=${w.length} keywords=${keywords.length} msn=${m.length}`);
if (!keywords.length && !m.length) {
  console.error("Semua sumber gagal");
  process.exit(1);
}
fs.writeFileSync("data.json", JSON.stringify({
  updated: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
  keywords: keywords.slice(0, 120),
  msn: m.slice(0, 40),
}, null, 1));
