// /alerts/: OpenRouter price drops and new models from big labs over the last 30 days, from the saved daily
// prices (scripts/model-alerts.cjs). Also writes data/api/alerts.json and alerts.xml (RSS). Labs the visitor
// follows in "Your feed" on the homepage (localStorage "uc-follow") are highlighted and can be shown alone.
const fs = require("fs");
const path = require("path");
const { modelAlerts, alertLine } = require("./model-alerts.cjs");

module.exports = function alertsPage({ page, esc, SITE, ROOT }) {
  const A = modelAlerts(ROOT, { days: 30 });
  fs.writeFileSync(path.join(ROOT, "data", "api", "alerts.json"), JSON.stringify(A));
  const xml = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  fs.writeFileSync(path.join(ROOT, "alerts.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Upcurrent: AI model price drops and new models</title><link>${SITE}alerts/</link><description>OpenRouter price drops of 10% or more, and new models from big labs, from Upcurrent's saved daily prices.</description><language>en</language>
<atom:link href="${SITE}alerts.xml" rel="self" type="application/rss+xml"/>
${A.events.slice(0, 60).map(e => `<item><title>${xml(alertLine(e))}</title><link>https://openrouter.ai/${xml(e.id)}</link><guid isPermaLink="false">${xml(`${e.type}-${e.day}-${e.id}`)}</guid><pubDate>${new Date(e.day + "T12:00:00Z").toUTCString()}</pubDate><category>${xml(e.lab)}</category></item>`).join("\n")}
</channel></rss>
`);
  const LABMAP = { anthropic: "anthropic", openai: "openai", google: "google", meta: "meta|meta-llama", qwen: "qwen", deepseek: "deepseek", mistral: "mistralai", microsoft: "microsoft", nvidia: "nvidia", xai: "x-ai", moonshot: "moonshotai", minimax: "minimax", amazon: "amazon" };
  const byDay = {};
  for (const e of A.events) (byDay[e.day] ||= []).push(e);
  const dlabel = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const drops = A.events.filter(e => e.type === "drop").length, fresh = A.events.filter(e => e.type === "new").length;
  const body = `<style>
.al-bar{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.al-bar button{font:600 14px var(--font-body);color:var(--ink);background:var(--rail);border:1.5px solid var(--line);border-radius:var(--radius-md);padding:7px 12px;cursor:pointer}.al-bar button[aria-pressed=true]{background:var(--accent);color:#141311;border-color:#000}
.al-day h2{margin:26px 0 6px;font-size:20px}.al-list{list-style:none;padding:0;margin:0}.al-list li{display:grid;grid-template-columns:110px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.al-k{font:700 11px var(--font-mono);text-transform:uppercase;letter-spacing:.07em;padding-top:3px}.al-k.drop{color:#6fe0a0}.al-k.new{color:#6cb8f0}.al-list li.mine{background:linear-gradient(90deg,rgba(185,163,255,.12),transparent)}.al-list .lab{color:var(--muted);font-size:13.5px}
@media(max-width:560px){.al-list li{grid-template-columns:1fr;gap:2px}}</style>
<section><div class="eyebrow">Model alerts · last 30 days</div><h1>AI model price drops and new models</h1>
<p class="lede">${drops} price drops of 10% or more and ${fresh} new models from big labs on OpenRouter since ${esc(dlabel(A.events[A.events.length - 1]?.day || A.since || ""))}, worked out from Upcurrent's saved daily prices. Updated every 30 minutes.</p>
<p><a href="../alerts.xml">RSS feed</a> · <a href="#alerts-email">Get them by email</a> · <a href="../llm-api-pricing/">Compare every price</a></p>
<div class="al-bar" role="group" aria-label="Show"><button type="button" data-al="all" aria-pressed="true">All</button><button type="button" data-al="drop" aria-pressed="false">Price drops</button><button type="button" data-al="new" aria-pressed="false">New models</button><button type="button" data-al="mine" aria-pressed="false" id="alMine" hidden>Labs I follow</button></div>
${Object.entries(byDay).map(([d, ev]) => `<div class="al-day"><h2>${esc(dlabel(d))}</h2><ul class="al-list">${ev.map(e => `<li data-t="${e.type}" data-lab="${esc(e.lab)}"><span class="al-k ${e.type}">${e.type === "new" ? "New model" : "Price drop"}</span><span><a href="https://openrouter.ai/${esc(e.id)}" rel="nofollow noopener">${esc(e.name)}</a> <span class="lab">${esc(e.lab)}</span><br>${esc(alertLine(e).replace(/^(New from [^:]+|Price drop): [^,]+, /, ""))}</span></li>`).join("")}</ul></div>`).join("") || "<p>No price drops or new models yet.</p>"}
</section>
<section id="alerts-email" class="alertbox"><h2>Get model alerts by email</h2><p>One short email on the days a model gets cheaper, a big lab releases a new model, or a model goes free or stops being free. Nothing on other days. Unsubscribe any time.</p><form class="nla" action="https://buttondown.com/api/emails/embed-subscribe/anmolsrivastavadev" method="post" target="_blank" onsubmit="try{window.goatcounter&&goatcounter.count&&goatcounter.count({path:'model-alert-signup',title:'Model alert signup',event:true})}catch(e){}"><input type="email" name="email" required placeholder="you@example.com" aria-label="Email address for model alerts" autocomplete="email"><input type="hidden" name="metadata__price_alerts" value="yes"><input type="hidden" name="metadata__alerts_only" value="yes"><button type="submit">Alert me</button></form></section>
<script>(()=>{const M=${JSON.stringify(LABMAP)};let on=[];try{on=JSON.parse(localStorage.getItem("uc-follow")||"[]")}catch(e){}
const re=on.filter(k=>M[k]).map(k=>M[k]).join("|"),R=re?new RegExp("^("+re+")$"):null,mine=document.getElementById("alMine");
document.querySelectorAll(".al-list li").forEach(li=>{if(R&&R.test(li.dataset.lab))li.classList.add("mine")});if(R)mine.hidden=false;
document.querySelector(".al-bar").addEventListener("click",e=>{const b=e.target.closest("[data-al]");if(!b)return;const f=b.dataset.al;
document.querySelectorAll("[data-al]").forEach(x=>x.setAttribute("aria-pressed",x===b));
document.querySelectorAll(".al-list li").forEach(li=>{li.hidden=!(f==="all"||li.dataset.t===f||(f==="mine"&&li.classList.contains("mine")))});
document.querySelectorAll(".al-day").forEach(d=>{d.hidden=![...d.querySelectorAll("li")].some(li=>!li.hidden)})});})();</script>`;
  const html = page({ title: "AI Model Price Drops and New Models (Last 30 Days) | Upcurrent", description: `${drops} OpenRouter price drops and ${fresh} new models from big labs in the last 30 days, from saved daily prices. RSS and email alerts.`, canonical: SITE + "alerts/", body, ld: [], up: "../", h1: "AI model price drops and new models" });
  fs.mkdirSync(path.join(ROOT, "alerts"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "alerts", "index.html"), html);
  return A;
};
