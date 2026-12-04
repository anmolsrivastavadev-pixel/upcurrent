(() => {
  const C = window.UpcurrentCore, $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const tick = () => { $("ntTime").textContent = new Date().toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }) + " UK"; };
  tick(); setInterval(tick, 30000);
  const get = () => { try { return JSON.parse(localStorage.getItem("uc-follow") || "[]"); } catch (e) { return []; } };
  const set = a => { try { localStorage.setItem("uc-follow", JSON.stringify(a)); } catch (e) {} };
  const KL = { repo: "Repo", model: "Model", paper: "Paper", launch: "Launch", free: "Free", news: "News" };
  const hist = h => h.hist ? ` · <a href="https://upcurrent.dev/item/?id=${encodeURIComponent(h.hist)}" >History</a>` : "";
  let D = null, editing = false;
  function feed() {
    if (!D) return;
    const on = get(), pick = $("ntPick");
    $("ntEdit").textContent = editing ? "Done" : "Edit";
    const chips = list => list.map(([k, n]) => `<button type="button" data-f="${k}" aria-pressed="${on.includes(k)}">${esc(n)}</button>`).join("");
    pick.innerHTML = (editing || !on.length) ? `<div class="nt-chips">${chips(C.FOLLOW_TOPICS)}</div><div class="nt-chips">${chips(C.FOLLOW_LABS)}</div>` : "";
    const items = C.feedItems(D);
    if (!on.length) { $("ntFeedH").textContent = "Pick topics or labs"; $("ntFeed").innerHTML = ""; return; }
    $("ntFeedH").textContent = "Your feed";
    const hits = C.matchFollow(items, on).slice(0, 10);
    $("ntFeed").innerHTML = hits.length ? hits.map(h => `<li><span class="nt-k">${KL[h.kind]}</span><a href="${esc(h.url === "#free" ? "https://upcurrent.dev/#free" : h.url)}" >${esc(h.title)}</a><small>${esc(h.meta)} · ${esc(h.why.join(", "))}${hist(h)}</small></li>`).join("") : `<li><small>Nothing from your picks right now.</small></li>`;
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-f]");
    if (b) { const k = b.dataset.f, a = get(); set(a.includes(k) ? a.filter(x => x !== k) : [...a, k]); feed(); return; }
    if (e.target.id === "ntEdit") { editing = !editing; feed(); }
  });
  fetch("https://upcurrent.dev/data/api/today.json", { cache: "no-cache" }).then(r => r.json()).then(j => {
    D = j;
    const brief = C.todayInAI(D);
    if (brief.length) { $("ntBriefList").innerHTML = brief.map(l => `<li><b>${esc(l.k)}</b> ${l.url ? `<a href="${esc(l.url)}" >${esc(l.text)}</a>` : esc(l.text)}</li>`).join(""); $("ntBrief").hidden = false; }
    const rising = C.feedItems({ rising: D.rising }).slice(0, 8);
    $("ntRising").innerHTML = rising.map(h => `<li><span class="nt-k">${KL[h.kind]}</span><a href="${esc(h.url)}" >${esc(h.who && (h.kind === "repo" || h.kind === "model") ? h.who + "/" : "")}${esc(h.title)}</a><small>${esc(h.meta)}${hist(h)}</small></li>`).join("");
    feed();
  }).catch(() => { $("ntRising").innerHTML = "<li><small>Could not load today's data.</small></li>"; });
  fetch("https://upcurrent.dev/data/api/alerts.json", { cache: "no-cache" }).then(r => r.json()).then(A => {
    $("ntAlerts").innerHTML = (A.events || []).slice(0, 4).map(e => `<li><span class="nt-k">${e.type === "new" ? "New" : "Drop"}</span><a href="https://openrouter.ai/${esc(e.id)}" >${esc(e.name)}</a><small>${e.type === "new" ? `$${e.in} in / $${e.out} out per 1M` : `${e.pctOut <= -10 ? `output $${e.wasOut} → $${e.out}` : `input $${e.wasIn} → $${e.in}`} per 1M`} · ${esc(new Date(e.day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" }))}</small></li>`).join("") || "<li><small>No alerts in the last 30 days.</small></li>";
  }).catch(() => {});
  fetch("https://upcurrent.dev/data/api/coverage.json", { cache: "no-cache" }).then(r => r.json()).then(Cv => {
    $("ntLaunch").innerHTML = (Cv.launches || []).slice(0, 4).map(l => `<li><a href="${esc(l.url)}" >${esc(l.title)}</a><small>${l.points} points · <a href="${esc(l.hn)}" >${l.comments} comments</a></small></li>`).join("");
  }).catch(() => {});
})();
