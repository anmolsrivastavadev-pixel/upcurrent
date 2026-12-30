// Free model alerts: once a day, emails the people who asked for it (Buttondown metadata free_alerts = "yes")
// the AI models that became free yesterday on OpenRouter or OpenCode, and the ones that stopped being free
// (with the paid price when OpenRouter still sells the model).
// It compares yesterday's end-of-day free list with the day before's, so each new free model is announced
// once. It runs in the morning email workflow; the email's slug includes the date, and Buttondown refuses a
// second email with the same slug, so a later run the same day can't send it twice.
// A second email goes to people who asked for all model alerts (metadata price_alerts = "yes", from /alerts/):
// the same free changes plus yesterday's OpenRouter price drops and new models from big labs (scripts/model-alerts.cjs).
// Without BUTTONDOWN_API_KEY, or with DRY_RUN=1, it only prints what it would send.
require("./fetch-timeout.cjs");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DAILY = path.join(ROOT, "data", "api", "daily");
const SITE = "https://upcurrent.dev/";
const API = "https://api.buttondown.com/v1";
const key = process.env.BUTTONDOWN_API_KEY;
const FIRST_UTC_HOUR = 8, LAST_UTC_HOUR = 12; // send window, so it lands in the UK morning

const isChat = f => !/^(lyria|jev)\b/i.test(f.name);
const k = f => f.prov + "|" + f.name;
const dayStr = d => d.toISOString().slice(0, 10);
const read = day => { try { return JSON.parse(fs.readFileSync(path.join(DAILY, day + ".json"), "utf8")); } catch { return null; } };
// The paid price of a model that stopped being free, when OpenRouter still sells it (data/api/llm-pricing.json).
let PRICES = null;
const paid = f => {
  if (f.prov !== "OpenRouter" || !f.url) return null;
  try { PRICES = PRICES || JSON.parse(fs.readFileSync(path.join(ROOT, "data", "api", "llm-pricing.json"), "utf8")).models; } catch { return null; }
  const m = PRICES.find(p => p.id === f.url.replace("https://openrouter.ai/", "").replace(/:free$/, ""));
  return m ? `$${m.in} in / $${m.out} out per million tokens` : null;
};
const { modelAlerts, alertLine } = require("./model-alerts.cjs");
const { FREE_LIMITS } = require("../core.js");
const ctx = n => !n ? "" : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M tokens` : `${Math.round(n / 1000)}K tokens`;

async function main() {
  const now = new Date(), h = now.getUTCHours();
  if (!process.env.FORCE && (h < FIRST_UTC_HOUR || h >= LAST_UTC_HOUR)) return console.log(`Free alerts: outside the ${FIRST_UTC_HOUR}:00-${LAST_UTC_HOUR}:00 UTC window, skipping`);
  const y = new Date(now - 864e5), y2 = new Date(now - 2 * 864e5);
  const a = read(dayStr(y2)), b = read(dayStr(y));
  if (!a || !b) return console.log("Free alerts: missing daily data, skipping");
  const before = new Set((a.free || []).filter(isChat).map(k)), after = new Set((b.free || []).filter(isChat).map(k));
  const added = (b.free || []).filter(isChat).filter(f => !before.has(k(f)));
  const ended = (a.free || []).filter(isChat).filter(f => !after.has(k(f)));
  const day0 = new Date(dayStr(y) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  await priceAlert(dayStr(y), day0, added, ended);
  if (!added.length && !ended.length) return console.log(`Free alerts: no free model changes on ${dayStr(y)}`);

  const day = new Date(dayStr(y) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  // Everyone on free alerts (metadata free_alerts = "yes") gets every change. People who ticked "only coding
  // models" (free_alerts = "coding") get a second email with just the models tagged good for coding, if any.
  await sendFree(dayStr(y), day, added, ended, "yes", "free-model-alert-");
  const addedC = added.filter(f => f.coding), endedC = ended.filter(f => f.coding);
  if (addedC.length || endedC.length) await sendFree(dayStr(y), day, addedC, endedC, "coding", "free-model-alert-coding-");
  else console.log(`Free alerts (coding only): no coding model changes on ${dayStr(y)}`);
}

const limitTxt = f => f.prov === "OpenRouter" ? " (limit: 20 requests a minute, 50 a day)" : f.prov === "OpenCode Zen" ? " (rate limit not published)" : "";
async function sendFree(ymd, day, added, ended, who, slugPrefix) {
  const coding = who === "coding";
  const subject = (coding ? "Coding: " : "") + (added.length && ended.length ? `${added.length} went free, ${ended.length} stopped being free (${day})`
    : added.length ? (added.length === 1 ? `Now free: ${added[0].name}` : `${added.length} AI models went free on ${day}`)
    : (ended.length === 1 ? `No longer free: ${ended[0].name}` : `${ended.length} AI models stopped being free on ${day}`));
  const lines = added.map(f => `- **${f.url ? `[${f.name}](${f.url})` : f.name}** on ${f.prov}${f.ctx ? `, ${ctx(f.ctx)} context` : ""}${f.prov === "OpenCode Zen" ? " (works inside OpenCode)" : ""}${f.coding ? ", good for coding" : ""}${limitTxt(f)}`);
  const endLines = ended.map(f => { const p = paid(f); return `- **${f.url ? `[${f.name}](${p ? f.url.replace(/:free$/, "") : f.url})` : f.name}** on ${f.prov}${p ? `: now paid, ${p}` : ": no longer free"}`; });
  const body = [added.length ? `These ${coding ? "coding " : ""}AI models became free on ${day}:\n\n${lines.join("\n")}` : "",
    ended.length ? `**These stopped being free on ${day}.** If you use one, switch to another free model or check the paid price before your next request:\n\n${endLines.join("\n")}` : "",
    `Rate limits: OpenRouter's free models allow ${FREE_LIMITS.OpenRouter.text}. ${FREE_LIMITS["OpenCode Zen"].text}.`,
    `Free offers often end within a couple of weeks. [See every free model right now](${SITE}free-ai-models/) or [how long free models usually last](${SITE}free-ai-models/history/).`,
    coding ? `You're getting this because you signed up for Upcurrent's free model alerts for coding models only. "Good for coding" means the model supports tool calling and is built for code, is one of OpenRouter's most-used programming models, or is served free in the OpenCode coding agent.`
      : "You're getting this because you signed up for Upcurrent's free model alerts."].filter(Boolean).join("\n\n");
  console.log(`::notice::Free alert${coding ? " (coding only)" : ""} for ${ymd}: ${subject}`);
  console.log(body);
  if (!key || process.env.DRY_RUN === "1") return console.log("Free alerts: dry run, not sending");

  const headers = { Authorization: `Token ${key}`, "Content-Type": "application/json", "X-Buttondown-Live-Dangerously": "true" };
  const r = await fetch(API + "/emails", { method: "POST", headers, body: JSON.stringify({
    // Kept off the public archive page, which shows the morning email only (one per day).
    subject, body, status: "about_to_send", slug: slugPrefix + ymd, archival_mode: "disabled",
    filters: { filters: [{ field: "subscriber.metadata.free_alerts", operator: "equals", value: who }], groups: [], predicate: "and" },
    metadata: { kind: coding ? "free-alert-coding" : "free-alert", day: ymd } }) });
  const t = await r.text();
  if (r.ok) return console.log(`::notice::Free alert${coding ? " (coding only)" : ""} sent for ${ymd}`);
  if (/slug|email_duplicate/i.test(t)) return console.log(`Free alerts: already sent for ${ymd} (${who})`);
  throw new Error(`Buttondown ${r.status}: ${t.slice(0, 300)}`);
}
// All model alerts: free changes + price drops + new models from big labs, for price_alerts subscribers.
async function priceAlert(ymd, day, added, ended) {
  const ev = modelAlerts(ROOT).events.filter(e => e.day === ymd);
  const drops = ev.filter(e => e.type === "drop"), fresh = ev.filter(e => e.type === "new");
  if (!drops.length && !fresh.length && !added.length && !ended.length) return console.log(`Model alerts: nothing on ${ymd}`);
  const subject = [fresh.length && (fresh.length === 1 ? `New: ${fresh[0].name}` : `${fresh.length} new models`), drops.length && `${drops.length} price drop${drops.length === 1 ? "" : "s"}`, added.length && `${added.length} went free`, ended.length && `${ended.length} stopped being free`].filter(Boolean).join(", ") + ` (${day})`;
  const link = e => `[${e.name}](https://openrouter.ai/${e.id})`;
  const body = [
    fresh.length && `**New on OpenRouter from big labs**\n\n${fresh.map(e => `- ${alertLine(e).replace(/^New from [^:]+: [^,]+/, m => m.replace(e.name, link(e)))}`).join("\n")}`,
    drops.length && `**Price drops** (from one day's saved price to the next)\n\n${drops.map(e => `- ${alertLine(e).replace("Price drop: " + e.name, link(e))}`).join("\n")}`,
    added.length && `**Went free**\n\n${added.map(f => `- ${f.url ? `[${f.name}](${f.url})` : f.name} on ${f.prov}`).join("\n")}`,
    ended.length && `**Stopped being free**\n\n${ended.map(f => { const p = paid(f); return `- ${f.name} on ${f.prov}${p ? `: now ${p}` : ""}`; }).join("\n")}`,
    `[Every alert from the last 30 days](${SITE}alerts/) · [Compare prices](${SITE}llm-api-pricing/)`,
    "You're getting this because you signed up for Upcurrent's model alerts."].filter(Boolean).join("\n\n");
  console.log(`::notice::Model alert for ${ymd}: ${subject}`);
  console.log(body);
  if (!key || process.env.DRY_RUN === "1") return console.log("Model alerts: dry run, not sending");
  const headers = { Authorization: `Token ${key}`, "Content-Type": "application/json", "X-Buttondown-Live-Dangerously": "true" };
  const r = await fetch(API + "/emails", { method: "POST", headers, body: JSON.stringify({
    subject, body, status: "about_to_send", slug: `model-alert-${ymd}`, archival_mode: "disabled",
    filters: { filters: [{ field: "subscriber.metadata.price_alerts", operator: "equals", value: "yes" }], groups: [], predicate: "and" },
    metadata: { kind: "model-alert", day: ymd } }) });
  const t = await r.text();
  if (r.ok) return console.log(`::notice::Model alert sent for ${ymd}`);
  if (/slug|email_duplicate/i.test(t)) return console.log(`Model alerts: already sent for ${ymd}`);
  console.log(`::warning::Model alert failed: Buttondown ${r.status}: ${t.slice(0, 300)}`);
}

main().catch(e => { console.log(`::warning::Free alerts failed: ${e.message}`); });
