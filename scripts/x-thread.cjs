// Weekly X thread draft: /x-thread/ (noindex) and data/api/x-thread.json. A rolling "last 7 days" thread built
// only from Upcurrent's own numbers: repo star gains between saved days, new Hugging Face models, OpenRouter
// price drops and new models, free models, the most discussed thread, Show HN AI launches and the LMArena #1.
// Each post is kept under 280 characters (a link counts as 23), with a copy button and an X "post" link.
const fs = require("fs");
const path = require("path");
const { modelAlerts } = require("./model-alerts.cjs");

module.exports = function xThread({ page, esc, SITE, ROOT, days, data, ITEMS }) {
  const comma = n => Math.round(n).toLocaleString("en-US");
  const win = days.slice(-7), from = win[0], to = win[win.length - 1];
  const dl = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const posts = [];
  // Repos: biggest star gain between the first and last saved day of the week
  const repos = Object.values(ITEMS.items).filter(x => x.kind === "gh").map(x => {
    const w = x.days.filter(d => d.d >= from && d.stars != null);
    return w.length >= 2 ? { x, gain: w[w.length - 1].stars - w[0].stars, stars: w[w.length - 1].stars } : null;
  }).filter(r => r && r.gain > 0).sort((a, b) => b.gain - a.gain).slice(0, 3);
  // New Hugging Face models first spotted this week
  const models = Object.values(ITEMS.items).filter(x => x.kind === "hf" && x.first.slice(0, 10) >= from && !/gguf|awq|gptq|mlx|exl2|\b\d-?bit\b|fp8|int4/i.test(x.name)).sort((a, b) => b.peak - a.peak || (b.days.at(-1).likes || 0) - (a.days.at(-1).likes || 0)).slice(0, 3);
  const A = modelAlerts(ROOT, { days: 7 }).events;
  const drops = A.filter(e => e.type === "drop"), fresh = A.filter(e => e.type === "new");
  const freeNow = (data[to].free || []).length, newlyFree = new Map();
  for (const d of win) for (const f of data[d].free || []) if (f.added && !newlyFree.has(f.name)) newlyFree.set(f.name, f.prov);
  const talk = win.flatMap(d => data[d].discussions || []).sort((a, b) => (b.com || 0) - (a.com || 0))[0];
  let cov = {};
  try { cov = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "api", "coverage.json"), "utf8")); } catch {}
  const launch = (cov.launches || []).find(l => !/f[u*]ck|sh[i*]t/i.test(l.title)), arena = cov.arena?.text?.rows?.[0];

  posts.push(`AI this week, by the numbers (${dl(from)} to ${dl(to)}), from Upcurrent's daily tracking of repos, models and prices 🧵`);
  if (repos.length) posts.push(`Fastest-growing AI repos on GitHub this week:\n\n${repos.map((r, i) => `${i + 1}. ${r.x.name}: +${comma(r.gain)} stars (${comma(r.stars)} total)`).join("\n")}`);
  if (models.length) posts.push(`New models people are trying on Hugging Face:\n\n${models.map(m => `• ${m.name}${m.local ? `, runs in about ${m.local.needGB} GB` : ""}${m.days.at(-1).likes ? `, ♥ ${comma(m.days.at(-1).likes)}` : ""}`).join("\n")}`);
  if (drops.length || fresh.length) {
    const lines = [];
    if (fresh.length) lines.push(`${fresh.length} new model${fresh.length === 1 ? "" : "s"} from big labs on OpenRouter${fresh.length ? `, including ${fresh.slice(0, 2).map(e => e.name).join(" and ")}` : ""}.`);
    if (drops.length) { const out = drops.filter(e => e.pctOut <= -10), b = (out.length ? out : drops).slice().sort((a, b) => (out.length ? a.pctOut - b.pctOut : a.pctIn - b.pctIn))[0]; lines.push(`${drops.length} price drop${drops.length === 1 ? "" : "s"} of 10%+. Biggest: ${b.name}, ${b.pctOut <= -10 ? `output $${b.wasOut} → $${b.out}` : `input $${b.wasIn} → $${b.in}`} per 1M tokens.`); }
    posts.push(`API prices this week:\n\n${lines.join("\n\n")}`);
  }
  if (freeNow) posts.push(`${freeNow} AI models are free to use right now${newlyFree.size ? `. Newly free this week: ${[...newlyFree.keys()].slice(0, 3).join(", ")}${newlyFree.size > 3 ? ` and ${newlyFree.size - 3} more` : ""}` : ""}.`);
  if (arena) posts.push(`Top of the LMArena text leaderboard: ${arena.model} (${arena.org}), rated ${arena.rating} from ${comma(arena.votes)} human votes.`);
  if (talk) posts.push(`Most discussed AI thread of the week: "${talk.t.length > 150 ? talk.t.slice(0, 149).replace(/\s+\S*$/, "") + "…" : talk.t}", ${comma(talk.com)} comments on ${talk.src}.`);
  if (launch) posts.push(`Top AI launch on Show HN right now: ${launch.title.length > 140 ? launch.title.slice(0, 139) + "…" : launch.title} (${launch.points} points).`);
  posts.push(`All of this updates every 30 minutes, with each repo's and model's full history since 2 Oct: ${SITE}`);
  const len = t => t.replace(/https?:\/\/\S+/g, "x".repeat(23)).length;
  const thread = posts.map(t => len(t) <= 280 ? t : t.slice(0, 276) + "…");
  fs.writeFileSync(path.join(ROOT, "data", "api", "x-thread.json"), JSON.stringify({ updated: new Date().toISOString(), from, to, posts: thread }));
  const body = `<style>.xt{list-style:none;padding:0;margin:16px 0;counter-reset:x}.xt li{counter-increment:x;position:relative;padding:14px 16px 12px 46px;margin:0 0 12px;border:var(--edge);border-radius:var(--radius-md);background:var(--paper)}.xt li::before{content:counter(x);position:absolute;left:14px;top:14px;font:800 15px var(--font-mono);color:var(--accent)}.xt pre{white-space:pre-wrap;font:15px/1.5 var(--font-body);margin:0 0 8px}.xt .xa{display:flex;gap:10px;align-items:center;font-size:13px;color:var(--muted)}.xt button{font:600 13px var(--font-body);background:var(--chip);color:var(--ink);border:1.5px solid var(--line);border-radius:var(--radius-sm);padding:4px 10px;cursor:pointer}</style>
<section><div class="eyebrow">Draft · ${esc(dl(from))} to ${esc(dl(to))}</div><h1>This week's X thread</h1>
<p class="lede">A ready-to-post thread built only from Upcurrent's numbers for the last 7 days. It rebuilds every 30 minutes, so post it whenever suits (Friday works well). Copy each post, or open the first one on X and reply to it with the rest.</p>
<p><button type="button" id="xtAll">Copy the whole thread</button></p>
<ol class="xt">${thread.map((t, i) => `<li><pre>${esc(t)}</pre><div class="xa"><button type="button" data-xt="${i}">Copy</button>${i === 0 ? `<a href="https://x.com/intent/post?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">Post on X</a>` : ""}<span>${len(t)}/280</span></div></li>`).join("")}</ol></section>
<script>(()=>{const T=${JSON.stringify(thread).replace(/</g, "\\u003c")};const cp=(s,b)=>navigator.clipboard.writeText(s).then(()=>{const o=b.textContent;b.textContent="Copied";setTimeout(()=>b.textContent=o,1200)});
document.addEventListener("click",e=>{const b=e.target.closest("[data-xt]");if(b)cp(T[+b.dataset.xt],b);if(e.target.id==="xtAll")cp(T.join("\\n\\n---\\n\\n"),e.target)});})();</script>`;
  fs.mkdirSync(path.join(ROOT, "x-thread"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "x-thread", "index.html"), page({ title: "This week's AI thread draft | Upcurrent", description: "A weekly X thread draft built from Upcurrent's numbers.", canonical: SITE + "x-thread/", body, ld: [], up: "../", noindex: true, h1: "This week's X thread" }));
  return thread;
};
