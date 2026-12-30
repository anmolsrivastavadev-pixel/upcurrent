// "What held up": for each GitHub repo that made the top 5 of "Climbing fastest" on any day in a range,
// its stars on the first of those days next to its stars now (data/api/repo-facts.json, refreshed every
// update for every repo that has ever made the top 5). Used by the weekly reports and the Monday email.
const fs = require("fs");
const path = require("path");

const starsOf = r => { const m = (r.meta || []).find(x => /^★/.test(x)); return m ? Number(m.replace(/[^\d]/g, "")) : null; };
function loadFacts(root) { try { return JSON.parse(fs.readFileSync(path.join(root, "data", "api", "repo-facts.json"), "utf8")); } catch { return {}; } }

// days: sorted YYYY-MM-DD list; data: { day: daily file }; from/to: inclusive range of days to look at.
function heldUp(days, data, facts, from, to) {
  const first = new Map();
  for (const d of days.filter(d => d >= from && d <= to)) (data[d].rising || []).slice(0, 5).forEach(r => {
    if (r.src !== "gh") return;
    const repo = `${r.owner}/${r.name}`, s0 = starsOf(r);
    if (!first.has(repo) && s0) first.set(repo, { repo, day: d, s0, formerly: r.formerly || null });
  });
  // Latest stars seen in the daily files, for when repo-facts doesn't have the repo.
  const last = repo => { for (const d of [...days].reverse()) { const g = (data[d].github || []).find(x => x.repo === repo); if (g) return g.stars; const r = (data[d].rising || []).find(x => x.src === "gh" && `${x.owner}/${x.name}` === repo); if (r) return starsOf(r); } return null; };
  return [...first.values()].map(x => {
    const F = facts[x.repo] || {};
    const now = F.gone ? null : (F.stars ?? last(x.repo));
    const ratio = now && x.s0 ? now / x.s0 : null;
    const verdict = F.gone ? "Removed from GitHub" : ratio == null ? "No newer data" : ratio >= 2 ? "Kept climbing" : ratio >= 1.2 ? "Still growing" : "Faded";
    return { ...x, now, gone: !!F.gone, pct: ratio == null ? null : Math.round((ratio - 1) * 100), verdict };
  }).sort((a, b) => (b.pct ?? -1e9) - (a.pct ?? -1e9));
}
const VERDICTS = ["Kept climbing", "Still growing", "Faded", "Removed from GitHub"];
module.exports = { heldUp, loadFacts, VERDICTS };
