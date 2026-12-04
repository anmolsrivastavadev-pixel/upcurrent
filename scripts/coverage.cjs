// Coverage gaps, from official APIs and RSS only (no scraping). Writes data/api/coverage.json:
//   arena:    LMArena's own leaderboard dataset on Hugging Face (lmarena-ai/leaderboard-dataset), read through
//             Hugging Face's datasets-server API: top models overall for text, webdev and vision
//   launches: Show HN posts about AI from the last 48 hours, from Hacker News's official Algolia search API
//   funding:  AI funding rounds from TechCrunch's official RSS feeds (AI and Venture), headlines that name a raise
// A source that fails keeps its last good data, so the page never goes blank. Runs in the data workflow.
require("./fetch-timeout.cjs");
const fs = require("fs");
const path = require("path");
const { parseFeed } = require("../core.js");

const OUT = path.join(__dirname, "..", "data", "api", "coverage.json");
const UA = { "User-Agent": "Upcurrent (https://upcurrent.dev/; data bot)" };
const get = async (url, type = "json") => { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${r.status} ${url}`); return type === "json" ? r.json() : r.text(); };

async function arena() {
  const out = {};
  for (const config of ["text", "webdev", "vision"]) {
    const q = `https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&config=${config}&split=latest&where=${encodeURIComponent(`"category"='overall'`)}&orderby=${encodeURIComponent('"rank"')}&offset=0&length=15`;
    const d = await get(q);
    const rows = (d.rows || []).map(r => r.row).filter(r => r && r.model_name);
    if (rows.length) out[config] = { published: rows[0].leaderboard_publish_date || null, rows: rows.map(r => ({ rank: r.rank, model: r.model_name, org: r.organization, license: r.license, rating: Math.round(r.rating), ci: Math.round((r.rating_upper - r.rating_lower) / 2), votes: r.vote_count })) };
  }
  if (!Object.keys(out).length) throw new Error("no arena rows");
  return out;
}

async function launches() {
  const since = Math.floor(Date.now() / 1000) - 48 * 3600;
  const d = await get(`https://hn.algolia.com/api/v1/search?tags=show_hn&numericFilters=created_at_i>${since},points>=5&hitsPerPage=100`);
  const AI = /\b(ai|llm|llms|gpt|claude|gemini|agent|agents|agentic|model|models|mcp|rag|embedding|inference|prompt|copilot|openai|anthropic|ollama|transformer|neural|ml)\b/i;
  return (d.hits || []).filter(h => AI.test(h.title)).sort((a, b) => b.points - a.points).slice(0, 12)
    .map(h => ({ title: h.title.replace(/^Show HN:\s*/i, ""), url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`, hn: `https://news.ycombinator.com/item?id=${h.objectID}`, points: h.points, comments: h.num_comments, at: h.created_at }));
}

async function funding() {
  const feeds = ["https://techcrunch.com/category/artificial-intelligence/feed/", "https://techcrunch.com/category/venture/feed/"];
  const RAISE = /\b(raises?|raised|raising|funding|valuation|valued|series [a-f]\b|seed round|seed funding|investment from|unicorn)\b/i;
  const AI = /\b(ai|a\.i\.|llm|agent|agents|agentic|model|models|machine learning|robot|robotics|genai|inference|gpu|chips?|openai|anthropic|data cent(er|re)s?)\b/i;
  const seen = new Set(), out = [];
  for (const f of feeds) {
    let items = [];
    try { items = parseFeed(await get(f, "text")); } catch (e) { console.log(`::warning::coverage funding feed failed: ${e.message}`); continue; }
    for (const i of items) {
      if (seen.has(i.url) || Date.now() - Date.parse(i.at) > 14 * 864e5 || !RAISE.test(i.t) || !(AI.test(i.t) || f.includes("artificial-intelligence"))) continue;
      seen.add(i.url);
      const amt = (i.t.match(/\$\s?\d+(?:\.\d+)?\s?(?:[mb]illion|[MBK]\b)/i) || [])[0] || null;
      out.push({ title: i.t, url: i.url, at: i.at, amount: amt, src: "TechCrunch" });
    }
  }
  if (!out.length) throw new Error("no funding headlines");
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 12);
}

(async () => {
  let prev = {};
  try { prev = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch {}
  const res = { updated: new Date().toISOString(), sources: {} };
  for (const [k, fn] of [["arena", arena], ["launches", launches], ["funding", funding]]) {
    try { res[k] = await fn(); res.sources[k] = { ok: true, at: res.updated }; }
    catch (e) { console.log(`::warning::coverage ${k} failed: ${e.message}`); res[k] = prev[k] ?? null; res.sources[k] = { ok: false, at: prev.sources?.[k]?.at || null }; }
  }
  fs.writeFileSync(OUT, JSON.stringify(res));
  console.log(`coverage: arena ${Object.keys(res.arena || {}).join("/")}, ${res.launches?.length ?? 0} launches, ${res.funding?.length ?? 0} funding`);
})();
