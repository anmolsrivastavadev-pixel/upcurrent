// Item history: one record per repo, model, paper or launch that has appeared in any of Upcurrent's daily files.
// Written to data/api/items.json and read by /item/?id=gh:owner/name (one noindexed page, so no new URLs for
// Google), and used to deepen the "what is X" pages. Every number comes from files Upcurrent already keeps:
//   data/api/daily/*.json            end-of-day lists since 2 Oct 2026 (rising, GitHub, models, discussions, free)
//   data/api/history.json            first time each repo/model was tracked and the milestones it passed
//   data/api/llm-pricing.json        today's OpenRouter prices; llm-pricing-daily/*.json the saved daily prices
// "Spotted before Hacker News" compares the first time Upcurrent tracked an item with the first Hacker News
// thread in the daily files that links to it. Only Hacker News threads Upcurrent kept are checked, so a missing
// match means "not in the threads Upcurrent tracked", never "never on Hacker News".
const fs = require("fs");
const path = require("path");

const norm = s => String(s || "").toLowerCase().replace(/[-_.](gguf|mlx|bf16|fp8|awq|gptq|instruct|it)$/g, "").replace(/[^a-z0-9]/g, "");
const sizeOf = (size, name) => {
  const z = String(size || "").match(/^(\d+(?:\.\d+)?)([BM])$/i) || String(name || "").match(/(?:^|[-_.])(\d+(?:\.\d+)?)([BM])(?=$|[-_.])/i);
  return z ? +z[1] / (/m/i.test(z[2]) ? 1000 : 1) : null;
};
const activeOf = name => { const m = String(name || "").match(/[-_.]A(\d+(?:\.\d+)?)B(?=$|[-_.])/i); return m ? +m[1] : null; };
// Smallest common machine whose memory holds the model at 4 bits (~0.6 GB per billion parameters + 1.5 GB for the
// chat, with AI getting about 70% of the memory). The same rule as /tools/can-my-laptop-run-it/.
const tierOf = p => [8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 512].find(t => p * 0.6 + 1.5 <= t * 0.7) || null;
const KIND = { gh: "repo", hf: "model", paper: "paper", ph: "launch" };

module.exports = function buildItems(days, data, ROOT) {
  const readJSON = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch { return null; } };
  const hist = readJSON("data/api/history.json") || {};
  const tracked = hist.tracked || {};
  const pricing = (readJSON("data/api/llm-pricing.json") || {}).models || [];
  const priceDir = path.join(ROOT, "data/api/llm-pricing-daily");
  const priceDays = fs.existsSync(priceDir) ? fs.readdirSync(priceDir).filter(f => f.endsWith(".json")).sort() : [];
  const items = new Map();
  const get = (id, base) => { let x = items.get(id); if (!x) { x = { id, kind: id.split(":")[0], name: base.name, url: base.url || null, desc: base.desc || "", cat: base.cat || "", days: [] }; items.set(id, x); } return x; };
  const dayOf = (x, day) => { let d = x.days.find(o => o.d === day); if (!d) { d = { d: day }; x.days.push(d); } return d; };
  const hn = []; // [day, at, link, url, title]

  for (const day of days) {
    const D = data[day] || {};
    (D.rising || []).forEach((r, i) => {
      if (!r.owner || !r.name) return;
      const id = `${r.src}:${r.owner}/${r.name}`, x = get(id, { name: `${r.owner}/${r.name}`, url: r.url, desc: r.desc, cat: r.cat });
      if (r.desc) x.desc = r.desc; if (r.cat) x.cat = r.cat; if (r.url) x.url = r.url;
      Object.assign(dayOf(x, day), { rank: i + 1, score: r.score });
    });
    (D.github || []).forEach(g => {
      const x = get("gh:" + g.repo, { name: g.repo, url: "https://github.com/" + g.repo, desc: g.desc, cat: g.cat });
      Object.assign(dayOf(x, day), { stars: g.stars, d24: g.d24, est: !!g.est, forks: g.forks, score: dayOf(x, day).score ?? g.score });
    });
    (D.models || []).forEach(m => {
      const x = get(`hf:${m.org}/${m.name}`, { name: `${m.org}/${m.name}`, url: `https://huggingface.co/${m.org}/${m.name}`, cat: m.cat });
      x.size = m.size || x.size; x.lic = m.lic || x.lic; x.released = m.at || x.released;
      Object.assign(dayOf(x, day), { dl: m.dl, grow: m.grow, likes: m.likes, score: dayOf(x, day).score ?? m.score });
    });
    (D.discussions || []).filter(t => t.src === "Hacker News").forEach(t => hn.push([day, t.at, String(t.link || "").toLowerCase(), t.url, t.t, t.up]));
  }

  // Moved or renamed repos (history.json "formerly", matched by GitHub repo id since 30 Dec 2026): the old
  // name's days join the new name's record, and the old id points to the new one.
  const alias = {};
  for (const [key, t] of Object.entries(tracked)) {
    if (!key.startsWith("gh:") || !(t.formerly || []).length) continue;
    const to = items.get(key) || get(key, { name: key.slice(3), url: "https://github.com/" + key.slice(3) });
    for (const old of t.formerly) {
      const from = items.get("gh:" + old);
      alias["gh:" + old] = key;
      if (!from) continue;
      for (const d of from.days) if (!to.days.some(o => o.d === d.d)) to.days.push(d);
      to.days.sort((a, b) => a.d.localeCompare(b.d));
      to.desc = to.desc || from.desc; to.cat = to.cat || from.cat;
      items.delete("gh:" + old);
    }
    to.formerly = t.formerly;
  }

  // Free models and prices, matched to Hugging Face models by name (exact after normalising, or the name plus a
  // short version number such as "ergo" -> "ergo-1.0"), and by lab.
  const lastDay = days[days.length - 1], freeNow = (data[lastDay] || {}).free || [];
  const freeEver = new Map(); // normalised slug -> first day free
  for (const day of days) for (const f of (data[day] || {}).free || []) {
    const slug = f.url ? f.url.split("/").pop().replace(/:free$/, "") : f.name.replace(/\s*free$/i, "");
    const k = norm(slug); if (k && !freeEver.has(k)) freeEver.set(k, day);
  }
  const nameMatch = (slugN, nameN) => slugN === nameN || (slugN.startsWith(nameN) && /^\d{1,3}$/.test(slugN.slice(nameN.length)));
  const labMatch = (lab, org) => { const l = norm(lab).replace(/^~/, ""), o = norm(org); return !!l && !!o && (o.startsWith(l) || l.startsWith(o) || o.includes(l)); };
  const priceSeries = id => priceDays.map(f => { const d = readJSON("data/api/llm-pricing-daily/" + f); const row = Array.isArray(d) ? d.find(r => r[0] === id) : null; return row ? { d: f.slice(0, 10), in: row[1], out: row[2] } : null; }).filter(Boolean);

  // "Should I switch?": for a model sold on OpenRouter, its two most useful comparisons, chosen by rule (no opinion):
  //   family: the same lab's earlier model with the closest output price (what you'd be switching from)
  //   rival:  the closest-priced model from another big lab, released in the last 180 days
  // Variants (batch, omni, vision, audio, image, free, ~latest aliases) are left out on both sides.
  const BIG = /^(openai|anthropic|google|deepseek|qwen|mistralai|x-ai|meta-llama|meta|moonshotai|z-ai|minimax|amazon|nvidia|tencent|xiaomi|cohere)$/;
  const plain = m => !/[:~]|batch|omni|-vl|vision|audio|image|tts|embed|guard|search|realtime|preview|-exp|contributor|-mt\d|ultraspeed|-code|coder|instruct-\d|\d{8}/i.test(m.id) && m.out > 0;
  const lr = (a, b) => Math.abs(Math.log(a / b));
  const pick = list => list.sort((a, b) => a.d - b.d || Date.parse(b.m.created) - Date.parse(a.m.created))[0]?.m || null;
  const freeIds = new Set(freeNow.filter(f => f.url && /openrouter/.test(f.url)).map(f => f.url.split("/").slice(-2).join("/").replace(/:free$/, "")));
  const card = (m, extra = {}) => m && { id: m.id, name: m.name.replace(/^[^:]+:\s*/, ""), lab: m.lab, in: m.in, out: m.out, ctx: m.ctx, created: (m.created || "").slice(0, 10), free: freeIds.has(m.id), ...extra };
  const switchFor = pr => {
    if (!pr || !plain(pr)) return null;
    const t = Date.parse(pr.created || 0);
    const fam = pick(pricing.filter(m => m.lab === pr.lab && m.id !== pr.id && plain(m) && Date.parse(m.created) < t && t - Date.parse(m.created) < 270 * 864e5).map(m => ({ m, d: lr(m.out, pr.out) })));
    const riv = pick(pricing.filter(m => m.lab !== pr.lab && BIG.test(m.lab) && plain(m) && t - Date.parse(m.created) < 180 * 864e5 && Date.parse(m.created) <= t + 864e5).map(m => ({ m, d: lr(m.out, pr.out) })));
    return { family: card(fam), rival: card(riv) };
  };

  // Rank vs everything tracked: peak 24h stars for repos, peak momentum score for everything else.
  const peakOf = x => x.kind === "gh" ? Math.max(0, ...x.days.map(d => d.d24 || 0)) : Math.max(0, ...x.days.map(d => d.score || 0));
  const all = [...items.values()];
  const byKind = {};
  for (const x of all) (byKind[x.kind] ||= []).push(peakOf(x));

  const out = {};
  for (const x of all) {
    x.days.sort((a, b) => a.d.localeCompare(b.d));
    const peak = peakOf(x), pool = byKind[x.kind];
    const t = tracked[x.id];
    const first = t?.first || (x.days[0] && x.days[0].d + "T23:59:00Z");
    const rec = {
      id: x.id, kind: x.kind, name: x.name, url: x.url, desc: x.desc, cat: x.cat, ...(x.formerly ? { formerly: x.formerly } : {}),
      first, firstV: t?.firstV ?? null, metric: t?.kind || null, nowV: t?.v ?? null, nowAt: t?.at ?? null, hits: t?.hits || [],
      daysOnList: x.days.filter(d => d.rank).length, bestRank: Math.min(...x.days.map(d => d.rank || 999)),
      peak, beat: pool.length > 1 ? Math.round(100 * pool.filter(p => p < peak).length / (pool.length - 1)) : null, pool: pool.length,
      days: x.days
    };
    if (rec.bestRank === 999) rec.bestRank = null;
    // Hacker News: first thread whose link points at the item.
    if (x.kind === "gh" || x.kind === "hf") {
      const needle = (x.kind === "gh" ? "github.com/" : "huggingface.co/") + x.name.toLowerCase();
      const h = hn.filter(r => r[2] && (r[2] === "https://" + needle || r[2].startsWith("https://" + needle + "/") || r[2].startsWith("https://" + needle + "#") || r[2].startsWith("https://www." + needle))).sort((a, b) => String(a[1]).localeCompare(String(b[1])))[0];
      if (h) rec.hn = { at: h[1] || h[0] + "T12:00:00Z", url: h[3], title: h[4], up: h[5], leadDays: Math.round((Date.parse(h[1] || h[0]) - Date.parse(first)) / 864e5 * 10) / 10 };
    }
    if (x.kind === "hf") {
      const [org, nm] = x.name.split("/"), p = sizeOf(x.size, nm);
      if (p && !/lora|adapter|embed|rerank/i.test(nm)) rec.local = { params: p, active: activeOf(nm), needGB: Math.ceil(p * 0.6 + 1.5), tier: tierOf(p) };
      rec.lic = x.lic || null; rec.released = x.released || null;
      const nN = norm(nm);
      const pr = nN.length >= 4 ? pricing.find(m => labMatch(m.lab || m.id.split("/")[0], org) && nameMatch(norm(m.id.split("/").pop()), nN)) : null;
      if (pr) { const s = priceSeries(pr.id); rec.price = { id: pr.id, name: pr.name, in: pr.in, out: pr.out, ctx: pr.ctx, since: s[0] || null }; const sw = switchFor(pr); if (sw && (sw.family || sw.rival)) rec.switch = { me: card(pr), ...sw }; }
      const fNow = freeNow.find(f => { const slug = f.url ? f.url.split("/").pop().replace(/:free$/, "") : f.name.replace(/\s*free$/i, ""); return nameMatch(norm(slug), nN) && (!f.url || labMatch(f.url.split("/").slice(-2)[0], org)); });
      const fFirst = [...freeEver.entries()].find(([k]) => nameMatch(k, nN));
      rec.free = fNow ? { now: true, prov: fNow.prov, url: fNow.url || null, since: fFirst ? fFirst[1] : null } : fFirst && nN.length >= 4 ? { now: false, since: fFirst[1] } : null;
    }
    out[x.id] = rec;
  }
  return { updated: new Date().toISOString(), trackingSince: days[0], count: all.length, items: out, alias };
};
module.exports.KIND = KIND;
