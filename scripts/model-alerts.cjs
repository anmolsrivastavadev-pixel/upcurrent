// Model alerts from the saved daily OpenRouter prices (data/api/llm-pricing-daily/YYYY-MM-DD.json, one row per
// model: [id, input $/M, output $/M, cached $/M]). Two kinds of event, worked out day by day:
//   drop: a model's input or output price fell by 10% or more from one saved day to the next
//   new:  a model from a big lab appeared on OpenRouter for the first time (not on the day prices started)
// Variants (batch, :free, ~latest aliases) are left out. Used by build-seo (alerts.json, alerts.xml, /alerts/)
// and by free-alerts.cjs (the alert email). Real numbers only: every event is a difference between two saved files.
const fs = require("fs");
const path = require("path");

const BIG = /^(openai|anthropic|google|deepseek|qwen|mistralai|x-ai|meta-llama|meta|moonshotai|z-ai|minimax|amazon|nvidia|tencent|xiaomi|cohere|microsoft|ai21|inception|liquid|thinkingmachines|perplexity)$/;
const skip = id => /[:~]|batch/i.test(id);

function modelAlerts(ROOT, { days = 30 } = {}) {
  const dir = path.join(ROOT, "data", "api", "llm-pricing-daily");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort() : [];
  let names = {};
  try { for (const m of JSON.parse(fs.readFileSync(path.join(ROOT, "data", "api", "llm-pricing.json"), "utf8")).models) names[m.id] = { name: m.name.replace(/^[^:]+:\s*/, ""), lab: m.lab, ctx: m.ctx }; } catch {}
  const events = [];
  let prev = null;
  for (const f of files) {
    let rows; try { rows = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch { continue; }
    if (!Array.isArray(rows)) continue;
    const day = f.slice(0, 10), cur = new Map(rows.filter(r => !skip(r[0])).map(r => [r[0], r]));
    if (prev) {
      for (const [id, r] of cur) {
        const lab = id.split("/")[0], nm = names[id] || { name: id.split("/").pop(), lab };
        const p = prev.get(id);
        if (!p) { if (BIG.test(lab)) events.push({ type: "new", day, id, name: nm.name, lab, in: r[1], out: r[2], ctx: nm.ctx || null }); continue; }
        const dIn = p[1] > 0 ? (r[1] - p[1]) / p[1] : 0, dOut = p[2] > 0 ? (r[2] - p[2]) / p[2] : 0;
        if ((dIn <= -0.1 || dOut <= -0.1) && r[1] >= 0 && r[2] >= 0) events.push({ type: "drop", day, id, name: nm.name, lab, in: r[1], out: r[2], wasIn: p[1], wasOut: p[2], pctIn: Math.round(dIn * 100), pctOut: Math.round(dOut * 100) });
      }
    }
    prev = cur;
  }
  const cutoff = files.length ? files[Math.max(0, files.length - days)].slice(0, 10) : "";
  return { since: files[0] ? files[0].slice(0, 10) : null, events: events.filter(e => e.day >= cutoff).sort((a, b) => b.day.localeCompare(a.day) || a.type.localeCompare(b.type)) };
}

// One line of text for an event, used by the page, the feed and the email.
function alertLine(e) {
  if (e.type === "new") return `New from ${e.lab}: ${e.name}, $${e.in} in / $${e.out} out per million tokens${e.ctx ? `, ${e.ctx >= 1e6 ? +(e.ctx / 1e6).toFixed(1) + "M" : Math.round(e.ctx / 1000) + "K"} context` : ""}`;
  const parts = [];
  if (e.pctIn <= -10) parts.push(`input $${e.wasIn} → $${e.in} (${e.pctIn}%)`);
  if (e.pctOut <= -10) parts.push(`output $${e.wasOut} → $${e.out} (${e.pctOut}%)`);
  return `Price drop: ${e.name}, ${parts.join(", ")} per million tokens`;
}

module.exports = { modelAlerts, alertLine };
