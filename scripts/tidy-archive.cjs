// One-off tidy of the public email archive (buttondown.com/<username>/archive).
// Before 28 Nov 2026 every time-zone send of the morning email, and every free model alert, showed up there
// as its own entry. This keeps the first morning email of each UTC day in the archive and switches archival
// off for the rest. It only changes archive visibility (archival_mode); nothing is sent again.
// DRY_RUN=1 (the default for manual runs) only lists what it would hide.
require("./fetch-timeout.cjs");
const API = "https://api.buttondown.com/v1";
const key = process.env.BUTTONDOWN_API_KEY;
if (!key) { console.log("::error::No BUTTONDOWN_API_KEY"); process.exit(1); }
const headers = { Authorization: `Token ${key}`, "Content-Type": "application/json" };
const dry = process.env.DRY_RUN !== "0";

async function api(method, url, body) {
  const r = await fetch(url.startsWith("http") ? url : API + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(`Buttondown ${r.status} on ${method} ${url.replace(API, "")}: ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : {};
}

async function main() {
  const emails = [];
  for (let url = "/emails?status=sent&archival_mode=enabled"; url; ) { const p = await api("GET", url); emails.push(...p.results); url = p.next; }
  emails.sort((a, b) => Date.parse(a.publish_date) - Date.parse(b.publish_date));
  const isAlert = e => e.metadata?.kind === "free-alert" || /^free-model-alert-/.test(e.slug || "");
  const kept = new Set(), hide = [];
  for (const e of emails) {
    const day = (e.publish_date || "").slice(0, 10);
    if (isAlert(e) || kept.has(day)) hide.push(e); else kept.add(day);
  }
  console.log(`::notice::${emails.length} archived emails; keeping ${kept.size} (one a day), hiding ${hide.length}.`);
  for (const e of hide) {
    console.log(`${dry ? "Would hide" : "Hiding"}: ${e.publish_date} ${e.subject}`);
    if (!dry) await api("PATCH", `/emails/${e.id}`, { archival_mode: "disabled" });
  }
}
main().catch(e => { console.error(`::error::${e.message}`); process.exit(1); });
