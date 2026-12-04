// Per-topic and per-lab RSS feeds (feeds/<key>.xml) and the /feeds/ page that lists them.
// Each feed holds the repos, models, papers, free models and headlines from the last 14 daily snapshots that
// match the topic or lab, using the same rules as "Your feed" on the homepage (core.js: feedItems, matchFollow).
// An item appears once, dated by the first snapshot it showed up in.
const fs = require("fs");
const path = require("path");
const C = require("../core.js");

module.exports = function topicFeeds({ page, esc, SITE, ROOT, days, data }) {
  const xml = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const recent = days.slice(-14);
  const KL = { repo: "Repo", model: "Model", paper: "Paper", launch: "Launch", free: "Free model", news: "Headline" };
  const all = [...C.FOLLOW_TOPICS, ...C.FOLLOW_LABS];
  const dir = path.join(ROOT, "feeds");
  fs.mkdirSync(dir, { recursive: true });
  const counts = {};
  for (const [key, name] of all) {
    const firstSeen = new Map();
    for (const d of recent) {
      const D = data[d];
      if (!D) continue;
      const when = D.about?.updated || d + "T23:59:00Z";
      for (const h of C.matchFollow(C.feedItems(D), [key])) {
        const url = h.url === "#free" ? SITE + "free-ai-models/" : h.url;
        const id = h.kind + "|" + (h.url === "#free" ? h.title + "|" + h.who : url);
        if (!firstSeen.has(id)) firstSeen.set(id, { ...h, url, when, day: d });
      }
    }
    const items = [...firstSeen.values()].sort((a, b) => b.day.localeCompare(a.day) || b.score - a.score).slice(0, 60);
    counts[key] = items.length;
    fs.writeFileSync(path.join(dir, key + ".xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Upcurrent: ${xml(name)}</title><link>${SITE}feeds/</link><description>New ${xml(name)} repos, models, papers, free models and headlines as Upcurrent spots them, checked every 30 minutes.</description><language>en</language>
<atom:link href="${SITE}feeds/${key}.xml" rel="self" type="application/rss+xml"/>
${items.map(h => `<item><title>${xml(`${KL[h.kind]}: ${h.who && h.kind !== "news" ? h.who + "/" : ""}${h.title}`)}</title><link>${xml(h.url)}</link><guid isPermaLink="false">${xml(key + "|" + h.kind + "|" + h.url + "|" + h.title)}</guid><pubDate>${new Date(h.when).toUTCString()}</pubDate><description>${xml([h.desc, h.kind === "news" ? h.who : h.meta, h.hist ? `Full history: ${SITE}item/?id=${encodeURIComponent(h.hist)}` : ""].filter(Boolean).join(" · "))}</description></item>`).join("\n")}
</channel></rss>
`);
  }
  const row = ([k, n]) => `<li><a href="${k}.xml">${esc(n)}</a> <span class="fd-n">${counts[k]} items in the last 14 days</span></li>`;
  const body = `<style>.fd-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:24px}.fd-cols ul{list-style:none;padding:0;margin:0}.fd-cols li{padding:8px 0;border-bottom:1px solid var(--line)}.fd-cols li a{font-weight:600}.fd-n{display:block;color:var(--muted);font-size:13px}</style>
<section><div class="eyebrow">RSS · ${all.length} feeds</div><h1>AI RSS feeds by topic and lab</h1>
<p class="lede">Follow one slice of AI in your feed reader: new agent repos, open models, free models, or everything from one lab. Each feed is built from Upcurrent's own tracking, checked every 30 minutes, and only adds an item the first time it shows up.</p>
<div class="fd-cols"><div><h2>Topics</h2><ul>${C.FOLLOW_TOPICS.map(row).join("")}</ul></div><div><h2>Labs</h2><ul>${C.FOLLOW_LABS.map(row).join("")}</ul></div></div>
<h2>Other feeds</h2><ul><li><a href="../feed.xml">Daily AI trends</a>: one item a day with what was rising.</li><li><a href="../alerts.xml">Model price drops and new models</a>: from saved OpenRouter prices.</li></ul>
<p>Prefer it in the browser? Pick topics in <a href="../#foryou">Your feed</a>, or make it <a href="../newtab/">your new tab page</a>.</p></section>`;
  fs.writeFileSync(path.join(dir, "index.html"), page({ title: "AI RSS Feeds by Topic and Lab: Agents, Open Models, Anthropic, OpenAI | Upcurrent", description: `${all.length} RSS feeds of new AI repos, models, papers and headlines, one per topic (agents, coding, open models, free models) and per lab (Anthropic, OpenAI, Google, Qwen and more).`, canonical: SITE + "feeds/", body, ld: [], up: "../", h1: "AI RSS feeds by topic and lab" }));
  return counts;
};
