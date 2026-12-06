// Tools for people who track AI news and repos, built on the data Upcurrent already collects.
//   /tools/                       hub, with favourites kept in the visitor's own browser
//   /tools/free-ai-finder/        pick a task -> the best free option today, its limits, 3 steps
//   /tools/token-counter/ and /tools/prompt-builder/ were removed on 4 Dec 2026; they redirect to /tools/.
//   /tools/can-my-laptop-run-it/  pick your machine -> which trending open models run, and the command to try
// Live numbers come from data/api/today.json (free models), data/api/llm-pricing.json (OpenRouter prices) and
// data/latest.json (Hugging Face trending), all refreshed every 30 minutes. Provider facts (limits, plans) were
// hand-checked on CHECKED from each provider's own docs, the same facts the free-ai-models guides use.
// Every tool runs in the browser: nothing typed into them is sent anywhere.
const fs = require("fs");
const path = require("path");
const CHECKED = "22 November 2026";

module.exports = function toolsCluster(last, h) {
  const { page, esc, link, faq, faqHtml, breadcrumb, clip, asOf, SITE, ROOT, capsOf, isChat, modelId, ctxLabel } = h;
  const out = {};
  const updated = last.about?.updated || new Date().toISOString();
  const when = asOf(updated);
  const TOOLS = `${SITE}tools/`;
  const json = o => JSON.stringify(o).replace(/</g, "\\u003c");
  const readJSON = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch { return null; } };
  const fmt = n => Number(n || 0).toLocaleString("en-GB");

  // ---- shared data ----
  const free = (last.free || []).filter(isChat).filter(f => !/router/i.test(f.name)).map(f => {
    const caps = capsOf(f.caps);
    return { name: f.name, prov: f.prov, ctx: f.ctx || 0, url: f.url || null, id: modelId(f),
      img: caps.includes("images"), tools: caps.includes("tool calling"), reason: caps.includes("reasoning") };
  });
  const orFree = free.filter(f => f.prov === "OpenRouter"), ocFree = free.filter(f => f.prov === "OpenCode Zen");
  const byCtx = (a, b) => b.ctx - a.ctx;
  // Upcurrent's own "Models on the move" list (today's daily file), with sizes for the ones we can read
  const upSize = m => { const z = String(m.size || "").match(/^(\d+(?:\.\d+)?)([BM])$/i) || String(m.name).match(/(?:^|[-_.])(\d+(?:\.\d+)?)([BM])(?=$|[-_.])/i); return z ? +z[1] / (/m/i.test(z[2]) ? 1000 : 1) : null; };
  const upModels = (last.models || []).filter(m => !/lora|adapter|embed|rerank/i.test(m.name)).map(m => ({ ...m, p: upSize(m) })).filter(m => m.p && m.p <= 1200);
  const tierOf = p => [8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 512].find(t => p * 0.6 + 1.5 <= t * 0.7) || null;
  const pages = n => Math.floor(n / 650); // about 500 words, or 650 tokens, of plain English on a page

  // The tool list, used by the hub, the "more tools" strip on each tool page and the homepage.
  const LIST = [
    { slug: "can-my-laptop-run-it", name: "Can my laptop run it?", icon: "▣", c: "#6fe0a0", line: "Pick your machine. See which trending open models fit in its memory, with the one command to run each." },
    { slug: "free-ai-finder", name: "Free model finder", icon: "◎", c: "#f5a524", line: "Pick a job: coding, long documents, images. Get today's best free model for it, its limits and how to start." }
  ];
  const MORE = [
    ["../llm-api-pricing/calculator/", "LLM API cost calculator", "Monthly cost for any model, from live prices"],
    ["../free-ai-models/calculator/", "Free LLM API calculator", "Do free tiers cover your requests a day?"],
    ["../free-ai-models/#finder", "Free model filter", "Filter today's free models by images, tools and context"],
    ["../free-ai-models/free-llm-api-key/", "Get a free API key", "Five steps to your first request"]
  ];

  // ---- shared CSS and bits ----
  const TCSS = `<style>
.tk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:18px}
.tk-card{position:relative;display:grid;gap:8px;align-content:start;padding:18px 18px 20px;background:var(--paper);border:var(--edge);border-radius:var(--radius-lg);box-shadow:var(--lift);color:var(--ink);text-decoration:none!important;transition:transform .12s,box-shadow .12s}
a.tk-card:hover,a.tk-card:focus-visible{transform:translate(-2px,-2px);box-shadow:7px 7px 0 #000}
.tk-card .ic{display:grid;place-items:center;width:42px;height:42px;border:2px solid #000;border-radius:var(--radius-md);box-shadow:var(--lift-sm);background:var(--c);color:#141311;font:900 22px/1 var(--font-display)}
.tk-card b{font:900 20px/1.1 var(--font-display);letter-spacing:-.01em}.tk-card span{color:var(--muted);font-size:14.5px}
.tk-card .go{font:700 12px var(--font-mono);text-transform:uppercase;letter-spacing:.08em;color:var(--link)}
.tk-star{position:absolute;top:12px;right:12px;width:36px;height:36px;border:2px solid var(--line);border-radius:var(--radius-md);background:var(--rail);color:var(--muted);font-size:18px;cursor:pointer}
.tk-star[aria-pressed=true]{color:#141311;background:var(--accent);border-color:#000}
.tool{padding:20px clamp(16px,3vw,26px) 24px;background:var(--paper);border:var(--edge);border-radius:var(--radius-lg);box-shadow:var(--lift);display:grid;gap:14px}
.tool label.f{display:grid;gap:6px;font-weight:700;font-size:15px}.tool [hidden]{display:none!important}
.tool select,.tool input[type=text],.tool input[type=number],.tool textarea{font:inherit;font-size:16px;color:var(--ink);background:var(--rail);border:var(--edge);border-radius:var(--radius-md);padding:10px 12px;width:100%;max-width:100%;box-shadow:var(--lift-sm)}
.tool textarea{min-height:170px;resize:vertical;font-family:var(--font-body)}
.tool .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips label{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:6px 14px;border:var(--edge);border-radius:var(--radius-md);font-size:15px;font-weight:600;cursor:pointer;background:var(--rail)}
.chips input{position:absolute;opacity:0;pointer-events:none}.chips label:has(input:checked){background:var(--accent);color:var(--accent-ink);border-color:#000;box-shadow:var(--lift-sm)}.chips label:has(input:focus-visible){outline:2px solid var(--accent);outline-offset:2px}
.btn2{font:900 15px var(--font-body);padding:11px 18px;border-radius:var(--radius-md);border:2px solid #000;background:var(--accent);color:var(--accent-ink);box-shadow:var(--lift-sm);cursor:pointer;min-height:44px}
.btn2.alt{background:var(--rail);color:var(--ink);border-color:var(--cream)}
.res{display:grid;gap:12px}.res h3{margin:6px 0 0}.panel{display:grid;gap:12px}.panel>*{margin:0}.panel h3{margin-top:10px}
.big{display:flex;flex-wrap:wrap;gap:10px}.big div{padding:12px 16px;border:2px solid #000;border-radius:var(--radius-md);background:var(--rail);box-shadow:var(--lift-sm)}.big b{display:block;font:900 30px/1 var(--font-display);color:var(--accent)}.big span{font-size:13px;color:var(--muted)}
.v{display:inline-block;font:700 11.5px var(--font-mono);text-transform:uppercase;letter-spacing:.06em;padding:2px 7px;border-radius:4px;border:1.5px solid #000;vertical-align:2px;margin-right:6px}
.v.ok{background:#5ad08f;color:#0d2a1a}.v.maybe{background:#f5a524;color:#141311}.v.no{background:#ff8a80;color:#2a0d0a}
.steps3{list-style:none;counter-reset:s;margin:0;padding:0;display:grid;gap:10px}.steps3 li{counter-increment:s;display:grid;grid-template-columns:34px 1fr;gap:10px;align-items:start}.steps3 li::before{content:counter(s);display:grid;place-items:center;width:30px;height:30px;border:2px solid #000;border-radius:var(--radius-md);background:var(--accent);color:var(--accent-ink);font:900 15px var(--font-display);box-shadow:2px 2px 0 #000}
.panel[hidden]{display:none}.note{font-size:14px;color:var(--muted)}
.out{white-space:pre-wrap;font:15px/1.55 var(--font-body);background:var(--rail);border:var(--edge);border-radius:var(--radius-md);padding:14px 16px;margin:0;box-shadow:none;max-height:420px;overflow:auto}
.tk-nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.tk-nav a,.tk-nav b{padding:6px 12px;border:var(--edge);border-radius:var(--radius-md);font-size:14px;text-decoration:none;box-shadow:2px 2px 0 #000}.tk-nav b{background:var(--cream);color:var(--accent-ink)}
</style>`;
  const nav = cur => `<nav class="tk-nav" aria-label="Tools"><a href="${cur ? "../" : "./"}">All tools</a>${LIST.map(t => t.slug === cur ? `<b>${esc(t.name)}</b>` : `<a href="${cur ? "../" : ""}${t.slug}/">${esc(t.name)}</a>`).join("")}</nav>`;
  const others = cur => `<section><h2>More free tools</h2><div class="tk-grid">${LIST.filter(t => t.slug !== cur).map(t => card(t, "../")).join("")}</div></section>`;
  const card = (t, up, star) => `<a class="tk-card" href="${up}${t.slug}/" style="--c:${t.c}" data-slug="${t.slug}"><span class="ic" aria-hidden="true">${t.icon}</span><b>${esc(t.name)}</b><span>${esc(t.line)}</span><span class="go">Open tool →</span></a>${star ? "" : ""}`;
  const privacy = `<p class="note">Runs in your browser. Nothing you type here is sent anywhere or saved.</p>`;
  const tool = (slug, { title, h1, lede, body, qa, crumb, eyebrow }) => {
    const url = `${TOOLS}${slug}/`;
    const html = `${TCSS}<section><div class="eyebrow">${esc(eyebrow || "Free tool")}</div><h1>${esc(h1)}</h1><p class="lede">${esc(lede)}</p>${nav(slug)}</section>
${body}
${others(slug)}
${faqHtml(qa)}`;
    out["tools/" + slug] = page({ title, h1, description: clip(lede, 160), canonical: url, body: html, up: "../../",
      ld: [faq(qa), breadcrumb([["Upcurrent", SITE], ["Tools", TOOLS], [crumb || h1, url]]),
        { "@context": "https://schema.org", "@type": "WebApplication", name: h1, url, applicationCategory: "UtilitiesApplication", operatingSystem: "Any (runs in the browser)", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, isAccessibleForFree: true }] });
  };
  const modelLink = (f, up) => f.prov === "OpenRouter" ? link(f.url, f.name) : `<a href="${up}free-ai-models/opencode/">${esc(f.name)}</a>`;
  const modelRow = (f, up, extra) => `<li><span class="t">${modelLink(f, up)}${f.id ? ` <code>${esc(f.id)}</code>` : ""}</span><span class="m">${esc([f.prov === "OpenCode Zen" ? "OpenCode (free inside the app)" : "OpenRouter", ctxLabel(f.ctx) && `${ctxLabel(f.ctx)} context`, extra].filter(Boolean).join(" · "))}</span></li>`;
  const list = (items, up, extra) => items.length ? `<ol class="rows">${items.map(f => modelRow(f, up, extra && extra(f))).join("")}</ol>` : `<p>None today. Free offers come and go, so check back tomorrow or get the <a href="${up}email.html">7am email</a>.</p>`;

  // ---- 1. Free AI finder ----
  {
    const up = "../../";
    const orChatSteps = `<ol class="steps3"><li><span>Sign in at <a href="https://openrouter.ai/" rel="nofollow noopener">openrouter.ai</a>. It's free and needs no card.</span></li><li><span>Open one of the models above and start a chat from its page.</span></li><li><span>Paste your text with a prompt from the <a href="../prompt-builder/">prompt builder</a>.</span></li></ol>`;
    const orLimits = `OpenRouter free models: 20 requests a minute and 50 a day (1,000 a day once you've bought 10 credits). Many free models say prompts may be logged, so don't paste anything private.`;
    const tasks = [
      { k: "code", name: "Help with coding", body: () => {
        const oc = [...ocFree].sort(byCtx).slice(0, 4), or = orFree.filter(f => f.tools).sort(byCtx).slice(0, 3);
        return `<h3>Best free pick today: an AI coding agent with free models</h3><p>OpenCode has <b>${ocFree.length}</b> models free inside the app today, no API key needed. The ones with the longest memory, so they can read more of your project at once:</p>${list(oc, up)}
<ol class="steps3"><li><span>Install OpenCode from <a href="https://opencode.ai/" rel="nofollow noopener">opencode.ai</a>.</span></li><li><span>Open a terminal in your project folder, run <code>opencode</code>, then type <code>/models</code>.</span></li><li><span>Pick a model marked Free and ask it to explain, fix or build something.</span></li></ol>
<h3>Other free ways to code with AI</h3><ul class="rows"><li><span class="t">${link("https://github.com/features/copilot/plans", "GitHub Copilot Free")}</span><span class="m">2,000 completions a month plus limited chat and agent use, inside VS Code. No card</span></li><li><span class="t"><a href="${up}free-ai-models/for-students/">Copilot Student</a></span><span class="m">Verified students on GitHub Education get Copilot's paid features free</span></li><li><span class="t">Any agent that takes an OpenAI-style key</span><span class="m">Point it at OpenRouter's free models. Best for tools today: ${or.map(f => esc(f.name)).join(", ") || "none"}</span></li></ul>
<p class="note">Limits: OpenCode doesn't publish limits for its free models, and free offers usually end within weeks. The <a href="${up}free-ai-models/history/">free model tracker</a> shows how long they last. More: <a href="${up}free-ai-models/coding-tools/">free AI coding tools</a>.</p>`; } },
      { k: "study", name: "Essay feedback and study help", body: () => {
        const m = orFree.filter(f => f.reason).sort(byCtx).slice(0, 3);
        return `<h3>Best free pick today: a reasoning model in your browser</h3><p>Reasoning models think before they answer, which helps with feedback and explanations. Free on OpenRouter right now:</p>${list(m.length ? m : [...orFree].sort(byCtx).slice(0, 3), up)}${orChatSteps}
<p class="note">${esc(orLimits)} Check your school or university's rules on AI before using it for assessed work. Ask for feedback and explanations, not for the essay itself.</p>`; } },
      { k: "pdf", name: "Summarise a long PDF or notes", body: () => {
        const m = [...free].sort(byCtx).slice(0, 4);
        return `<h3>Best free pick today: the longest memory</h3><p>To summarise a long document, the model must take it all in at once. These free models have the biggest context windows today:</p>${list(m, up, f => `about ${fmt(pages(f.ctx))} pages of text`)}
<ol class="steps3"><li><span>Copy the text out of your PDF, then pick a model whose context window above is big enough.</span></li><li><span>Sign in at <a href="https://openrouter.ai/" rel="nofollow noopener">openrouter.ai</a> (free, no card) and open the first model above.</span></li><li><span>Paste the text and ask: "Summarise this in 10 bullet points, then list the 5 key terms with definitions."</span></li></ol>
<p class="note">Pages are an estimate: about 650 tokens for a page of plain English. ${esc(orLimits)}</p>`; } },
      { k: "image", name: "Explain an image or screenshot", body: () => {
        const m = free.filter(f => f.img && f.prov === "OpenRouter").sort(byCtx).slice(0, 3);
        return `<h3>Best free pick today: a model that can see</h3><p>These free models accept images, so you can ask about a diagram, a graph, an error message or handwritten notes:</p>${list(m, up)}
<ol class="steps3"><li><span>Sign in at <a href="https://openrouter.ai/" rel="nofollow noopener">openrouter.ai</a>. It's free and needs no card.</span></li><li><span>Open one of the models above and start a chat. Attach your image.</span></li><li><span>Ask a clear question, like "What does this graph show, and what's the trend?"</span></li></ol><p class="note">${esc(orLimits)}</p>`; } },
      { k: "audio", name: "Turn a lecture recording into text", body: () => `<h3>Best free pick: Whisper on Groq</h3><p>Groq's free plan includes <b>whisper-large-v3</b> speech-to-text: 20 requests a minute, 2,000 a day and up to 7,200 seconds (2 hours) of audio an hour. No card needed.</p>
<ol class="steps3"><li><span>Make a free account at <a href="https://console.groq.com/" rel="nofollow noopener">console.groq.com</a> and create an API key.</span></li><li><span>Save your recording as an MP3 or M4A file.</span></li><li><span>Run this in a terminal, with your key in place of <code>YOUR_KEY</code>:</span></li></ol>
<pre><code>curl https://api.groq.com/openai/v1/audio/transcriptions \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -F model=whisper-large-v3 \\
  -F file=@lecture.mp3</code></pre>
<p>Google's Gemini API free tier also includes Gemini 3.5 Transcribe. Then paste the text into the <a href="#t-pdf" data-task="pdf">summariser</a>.</p><p class="note">Limits checked ${esc(CHECKED)} from <a href="https://console.groq.com/docs/rate-limits" rel="nofollow noopener">Groq's rate limits page</a>. More: <a href="${up}free-ai-models/groq/">Groq free API</a>.</p>` },
      { k: "app", name: "Build an app that uses AI", body: () => `<h3>Best free pick today: one free key, many models</h3><p>OpenRouter has <b>${orFree.length}</b> free models today behind one free key. Groq and Google's Gemini API have free tiers too, and all three work with the OpenAI libraries.</p>
<ul class="rows"><li><span class="t"><a href="${up}free-ai-models/openrouter/">OpenRouter</a></span><span class="m">${orFree.length} free models · 20 requests a minute, 50 a day (1,000 after buying 10 credits) · no card</span></li><li><span class="t"><a href="${up}free-ai-models/groq/">Groq</a></span><span class="m">gpt-oss-120b, gpt-oss-20b, qwen3.8-27b · 30 a minute, 1,000 a day per model · no card</span></li><li><span class="t"><a href="${up}free-ai-models/gemini/">Google Gemini API</a></span><span class="m">Flash models free · limits shown in Google AI Studio · free-tier data may be used by Google</span></li></ul>
<ol class="steps3"><li><span>Get a free key: <a href="${up}free-ai-models/free-llm-api-key/">here's how, in five steps</a>.</span></li><li><span>Install the OpenAI library (<code>pip install openai</code>) and set <code>base_url="https://openrouter.ai/api/v1"</code>.</span></li><li><span>Use a free model ID, like <code>${esc((orFree.find(f => f.tools) || orFree[0] || {}).id || "openrouter/free")}</code>.</span></li></ol>
<p class="note">Limits checked ${esc(CHECKED)}. Want to know if free tiers cover your app? Try the <a href="${up}free-ai-models/calculator/">free LLM API calculator</a>.</p>` },
      { k: "local", name: "Run AI offline on my laptop", body: () => `<h3>Run an open model on your own computer</h3><p>Free forever, works without internet, and nothing leaves your machine. Whether it runs depends on your memory.</p><p><a class="btn2" href="../can-my-laptop-run-it/" style="display:inline-block;text-decoration:none">Check what your laptop can run →</a></p>` }
    ];
    const body = `<section class="tool" id="finder"><div><h2 style="margin-bottom:4px">What do you want to do?</h2><p class="note">Updated ${esc(when)} from the free model lists Upcurrent checks every 30 minutes.</p></div>
<div class="chips" role="radiogroup" aria-label="Task">${tasks.map((t, i) => `<label><input type="radio" name="task" value="${t.k}"${i ? "" : " checked"}>${esc(t.name)}</label>`).join("")}</div>
<div class="res">${tasks.map((t, i) => `<div class="panel" id="t-${t.k}" data-panel="${t.k}"${i ? " hidden" : ""}>${t.body()}</div>`).join("")}</div></section>
<script>(()=>{const P=[...document.querySelectorAll("[data-panel]")],R=[...document.querySelectorAll("input[name=task]")];
function show(k){P.forEach(p=>p.hidden=p.dataset.panel!==k);R.forEach(r=>r.checked=r.value===k);try{history.replaceState(null,"","#"+k)}catch(e){}}
R.forEach(r=>r.addEventListener("change",()=>show(r.value)));document.querySelectorAll("[data-task]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();show(a.dataset.task)}));
const h=location.hash.slice(1).replace(/^t-/,"");if(P.some(p=>p.dataset.panel===h))show(h);})();</script>
<section><h2>How it picks</h2><p>Upcurrent reads OpenRouter's and OpenCode's model lists every 30 minutes and keeps the ones that cost nothing right now. For each task it ranks those free models by what the task needs: tool use for coding, reasoning for study help, the longest context window for long documents, and image input for pictures. Plan limits and setup steps were checked by hand on ${esc(CHECKED)} from each provider's own docs. Free offers change often, so the picks can change from one day to the next.</p></section>`;
    tool("free-ai-finder", { title: "Free AI Finder: the Best Free AI for Your Task Today", h1: "Free AI finder: the best free AI for your task", crumb: "Free AI finder",
      lede: "Pick what you want to do and get the best free AI for it today, with its limits and three steps to start. Built from free model lists checked every 30 minutes.",
      body, qa: [
        ["What is the best free AI for students?", `It depends on the task. For coding, OpenCode has ${ocFree.length} free models today and verified students get GitHub Copilot free. For essay feedback and study help, OpenRouter has ${orFree.length} free models you can chat with in the browser, with no card.`],
        ["Is there a free AI that can read a long PDF?", `Yes. The free model with the biggest context window today takes about ${fmt(pages(Math.max(0, ...free.map(f => f.ctx))))} pages of text at once. Copy the text in, then ask for a summary.`],
        ["Can I transcribe lectures with AI for free?", "Yes. Groq's free plan includes Whisper speech-to-text: 2,000 requests a day and up to 2 hours of audio an hour, with no card."],
        ["Do these free AI tools need a credit card?", "No. OpenRouter, OpenCode, Groq and Google's Gemini API free tier all start without a card."]] });
  }

  // ---- 4. Can my laptop run it? ----
  {
    const raw = readJSON("data/latest.json")?.raw?.hfModels || [];
    const CHATTY = /^(text-generation|image-text-to-text|any-to-any)$/;
    const SKIP = /uncensor|abliterat|nsfw|lora|adapter|tweet|-fp8|nvfp4|awq|gptq|-mlx|medgemma|cellgemma|harness|style-transfer/i;
    const sizeOf = id => { // total and active parameters, in billions, from the model's name (e.g. 35B-A3B)
      const s = id.split("/").pop(), m = s.match(/(?:^|[-_.])(\d+(?:\.\d+)?)[bB](?=$|[-_.])/);
      if (!m) return null;
      const a = s.match(/[-_.][aA](\d+(?:\.\d+)?)[bB](?=$|[-_.])/);
      return { total: +m[1], active: a ? +a[1] : null };
    };
    const ggufFor = (base) => raw.find(r => /gguf/i.test(r.id) && !SKIP.test(r.id) && ((r.tags || []).includes("base_model:quantized:" + base) || (r.tags || []).includes("base_model:" + base)));
    const seen = new Set(), models = [];
    for (const r of raw) {
      if (SKIP.test(r.id) || !(CHATTY.test(r.task || "") || (r.tags || []).includes("conversational"))) continue;
      const tags = r.tags || [], isG = /gguf/i.test(r.id) || tags.includes("gguf");
      const base = isG ? ((tags.find(t => t.startsWith("base_model:quantized:")) || "").slice(21) || r.id) : r.id;
      if (seen.has(base)) continue;
      const sz = sizeOf(base) || sizeOf(r.id);
      if (!sz || sz.total > 1000) continue;
      seen.add(base);
      const g = isG ? r : ggufFor(base);
      models.push({ n: base.split("/").pop(), id: base, p: sz.total, a: sz.active, g: g ? g.id : null, likes: r.likes || 0, img: /image/.test(r.task || "") });
      if (models.length >= 12) break;
    }
    const up = upModels.slice(0, 8).map(m => { const id = m.org + "/" + m.name, g = /gguf/i.test(m.name) ? id : ggufFor(id)?.id || null; return { n: m.name, id, p: m.p, a: (m.name.match(/[-_.]A(\d+(?:\.\d+)?)B(?=$|[-_.])/i) || [])[1] ? +m.name.match(/[-_.]A(\d+(?:\.\d+)?)B(?=$|[-_.])/i)[1] : null, g, score: m.score }; });
    const D = { models, up, when: asOf(readJSON("data/latest.json")?.fetchedAt || updated) };
    const memOpts = [8, 16, 18, 24, 32, 36, 48, 64, 96, 128];
    const body = `<section class="tool" id="laptop">
<div class="chips" role="radiogroup" aria-label="Your computer">${[["mac", "Mac with an Apple chip (M1 to M5)"], ["gpu", "Windows or Linux with an NVIDIA graphics card"], ["cpu", "Laptop without a graphics card"]].map(([v, n], i) => `<label><input type="radio" name="dev" value="${v}"${i ? "" : " checked"}>${esc(n)}</label>`).join("")}</div>
<div class="two"><label class="f" for="ram"><span id="ramL">Memory (RAM)</span><select id="ram">${memOpts.map(n => `<option value="${n}"${n === 16 ? " selected" : ""}>${n} GB</option>`).join("")}</select></label>
<label class="f" for="vram" id="vramW" hidden>Graphics card memory (VRAM)<select id="vram">${[4, 6, 8, 10, 12, 16, 24, 32].map(n => `<option value="${n}"${n === 8 ? " selected" : ""}>${n} GB</option>`).join("")}</select></label></div>
<p class="note">Not sure? On a Mac: Apple menu → About This Mac. On Windows: Settings → System → About for RAM, and Task Manager → Performance → GPU for graphics memory.</p>
<div class="res" id="lres" aria-live="polite"></div></section>
<script type="application/json" id="lkd">${json(D)}</script>
<script>(()=>{const D=JSON.parse(document.getElementById("lkd").textContent),$=id=>document.getElementById(id),O=$("lres");
const e=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const PACK=["unsloth","ggml-org","bartowski","lmstudio-community"],LABS=/^(Qwen|google|mistralai|microsoft|meta-llama|nvidia|ibm-granite|openbmb|tencent|LiquidAI|deepseek-ai|ai-sage|HuggingFaceTB|allenai|zai-org|moonshotai|MiniMaxAI|thinkingmachines|openai|prism-ml)$/;
const SKIP=/uncensor|abliterat|nsfw|heretic|unbound|lora|adapter|-old$|turbo|fusion|deleted|cyber|ternary/i,CHAT=/^(text-generation|image-text-to-text|any-to-any)$/;
let G={trend:D.models,top:[]},src="build";
const act=id=>{const m=id.match(/[-_.]A(\\d+(?:\\.\\d+)?)B(?=$|[-_.])/i);return m?+m[1]:null};
const rank=(own,bown)=>{const i=PACK.indexOf(own);return i>=0?i:own===bown?PACK.length:PACK.length+1};
function pick(list){const by=new Map();for(const m of list){const own=m.id.split("/")[0],base=((m.tags||[]).find(t=>t.startsWith("base_model:quantized:"))||"").slice(21)||m.id,bown=base.split("/")[0];
const p=m.gguf&&m.gguf.total;if(!p||p<3e8||p>1.2e12||SKIP.test(m.id)||SKIP.test(base)||(m.pipeline_tag&&!CHAT.test(m.pipeline_tag)))continue;
const key=base.toLowerCase().replace(/-(gguf|bf16)$/,"");let x=by.get(key);if(!x){x={n:base.split("/").pop().replace(/-(GGUF|BF16)$/i,""),id:base,p:+(p/1e9).toFixed(p<1e10?1:0),a:act(base)||act(m.id),g:null,r:99,ok:LABS.test(bown)};by.set(key,x)}
const r=rank(own,bown);if(PACK.includes(own))x.ok=true;if(r<x.r){x.r=r;x.g=m.id}}
return[...by.values()].filter(x=>x.ok&&x.g&&x.r<=PACK.length).slice(0,12).map(({r,ok,...x})=>x)}
const need=m=>m.p*0.6+1.5; // 4-bit weights (~0.6 GB per billion parameters) plus room for the conversation
function verdict(m,dev,ram,vram){const n=need(m),fast=(m.a||m.p)<=8;
if(dev==="mac"){if(n<=ram*0.7)return["ok","Runs well","Fits in your Mac's memory with room to spare."];if(n<=ram*0.85)return["maybe","Tight","Close other apps first; it will be slower."];return["no","Too big","Needs about "+Math.ceil(n)+" GB; your Mac can give AI about "+Math.floor(ram*0.7)+" GB."]}
if(dev==="gpu"){if(n<=vram)return["ok","Runs well","Fits on your graphics card."];if(n<=vram+ram*0.6)return["maybe","Runs, slower","Too big for your graphics card alone, so part of it runs on the processor."];return["no","Too big","Needs about "+Math.ceil(n)+" GB of memory."]}
if(n<=ram*0.6)return fast?["ok","Runs","Fits in memory"+(m.a?", and only "+m.a+"B parameters work at a time, so it's usable without a graphics card.":". Small enough to be usable on the processor.")]:["maybe","Runs, slowly","Fits in memory, but without a graphics card expect a few words a second."];return["no","Too big","Needs about "+Math.ceil(n)+" GB of free memory."]}
function group(list,dev,ram,vram){const rows=list.map(m=>({m,v:verdict(m,dev,ram,vram)})),order={ok:0,maybe:1,no:2};rows.sort((a,b)=>order[a.v[0]]-order[b.v[0]]||b.m.p-a.m.p);
return{ok:rows.filter(r=>r.v[0]!=="no").length,n:rows.length,html:"<ol class='rows'>"+rows.map(({m,v})=>"<li><span class='t'><span class='v "+v[0]+"'>"+v[1]+"</span><a href='https://huggingface.co/"+e(m.g||m.id)+"' rel='nofollow noopener'>"+e(m.n)+"</a></span><span class='m'>"+m.p+"B parameters"+(m.a?" ("+m.a+"B active)":"")+" · needs about "+Math.ceil(need(m))+" GB · "+e(v[2])+"</span>"+(v[0]!=="no"?(m.g?"<span class='m'>Try it: <code>ollama run hf.co/"+e(m.g)+"</code></span>":"<span class='m'>Search <b>"+e(m.n)+"</b> in LM Studio.</span>"):"")+"</li>").join("")+"</ol>"}}
function run(){const dev=document.querySelector("input[name=dev]:checked").value,ram=+$("ram").value,vram=+$("vram").value;$("vramW").hidden=dev!=="gpu";$("ramL").textContent=dev==="mac"?"Memory (unified memory)":"Memory (RAM)";
const u=D.up.length?group(D.up,dev,ram,vram):null,a=group(G.trend,dev,ram,vram),b=G.top.length?group(G.top,dev,ram,vram):null;
O.innerHTML="<div class='big'><div><b>"+(a.ok+(b?b.ok:0)+(u?u.ok:0))+"/"+(a.n+(b?b.n:0)+(u?u.n:0))+"</b><span>open models can run on this machine</span></div>"+(u?"<div><b>"+u.ok+"/"+u.n+"</b><span>of today's rising models on Upcurrent</span></div>":"")+"</div>"+(u?"<h3>Rising on Upcurrent today</h3>"+u.html:"")+"<h3>Trending on Hugging Face this week</h3>"+a.html+(b?"<h3>Most downloaded, ready to run</h3>"+b.html:"")+"<p class='note'>"+(src==="live"?"Live from Hugging Face, with real parameter counts.":"From Upcurrent's last check of Hugging Face trending ("+e(D.when)+"); sizes read from model names.")+"</p>"}
document.querySelectorAll("#laptop input,#laptop select").forEach(x=>x.addEventListener("input",run));run();
const q=s=>fetch("https://huggingface.co/api/models?filter=gguf&limit=80&expand[]=gguf&expand[]=pipeline_tag&expand[]=tags&sort="+s,{signal:AbortSignal.timeout?AbortSignal.timeout(9000):undefined}).then(r=>r.ok?r.json():Promise.reject());
Promise.all([q("trendingScore"),q("downloads")]).then(([t,d])=>{const T=pick(t),seen=new Set(T.map(m=>m.id));const B=pick(d).filter(m=>!seen.has(m.id)).slice(0,10);if(T.length>=4){G={trend:T,top:B};src="live";run()}}).catch(()=>{});})();</script>
<section><h2>How to run one</h2><ol class="steps3"><li><span>Install ${link("https://ollama.com/download", "Ollama")} (free, Mac, Windows and Linux), or ${link("https://lmstudio.ai/", "LM Studio")} if you'd rather click than type.</span></li><li><span>Copy the <code>ollama run</code> command next to a model that runs on your machine and paste it into a terminal. The first run downloads the model, which can take a while.</span></li><li><span>Chat in the terminal. It works offline, and nothing leaves your computer.</span></li></ol></section>
<section><h2>How it works out the memory</h2><p>Most people run open models "quantised" to 4 bits, which takes about 0.6 GB of memory per billion parameters, plus about 1.5 GB for the conversation. That's an estimate: longer chats and bigger context windows need more. A Mac lets AI use roughly 70% of its memory. Mixture-of-experts models (the ones with an "A" number like 35B-A3B) still need memory for every parameter, but only use the active ones for each word, so they run faster than their size suggests. The lists come straight from Hugging Face when you open this page: the trending and most downloaded GGUF models (the ready-to-run format Ollama and LM Studio use), from the original labs and well-known packagers like Unsloth, with uncensored remixes left out. Ollama picks a 4-bit file by default.</p></section>`;
    tool("can-my-laptop-run-it", { title: "Can My Laptop Run It? Local AI Model Checker", h1: "Can my laptop run it?", crumb: "Can my laptop run it",
      lede: "Pick your computer and memory to see which trending open AI models will run on it, how much memory each needs, and the one command to try it.",
      body, qa: [
        ["Can I run AI on a laptop with 8 GB of RAM?", "Yes, small models of up to about 8 billion parameters, quantised to 4 bits. They need roughly 5 to 6 GB of memory."],
        ["How much RAM do I need to run a local LLM?", "About 0.6 GB per billion parameters at 4 bits, plus 1.5 GB or so for the chat. So a 14B model needs about 10 GB and a 32B model about 21 GB."],
        ["Is running AI locally free?", "Yes. Open models and tools like Ollama and LM Studio are free, and nothing you type leaves your computer."]] });
  }

  // ---- hub ----
  {
    const url = TOOLS;
    const body = `${TCSS}<section><div class="eyebrow">Free · no sign-up · live data</div><h1>Try what's trending in AI</h1><p class="lede">Saw a model trending on Upcurrent? See if it runs on your machine, or find the best free model for a job today. Both use the same live data as the dashboard, refreshed every 30 minutes.</p>${nav("")}</section>
<section id="pinned" hidden><h2>Your pinned tools</h2><div class="tk-grid" id="pinGrid"></div></section>
<section><h2>Tools</h2><div class="tk-grid" id="allGrid">${LIST.map(t => `<div style="position:relative">${card(t, "")}<button type="button" class="tk-star" data-pin="${t.slug}" aria-pressed="false" aria-label="Pin ${esc(t.name)}">☆</button></div>`).join("")}</div><p class="note">Tap ☆ to pin a tool to the top. Pins are kept in this browser only.</p></section>
<section><h2>Rising on Upcurrent right now</h2><p>Today's fastest-moving open models from the <a href="../#models">dashboard</a>, with the smallest machine each one fits on. Updated ${esc(when)}.</p><ul class="rows">${upModels.slice(0, 6).map(m => { const t = tierOf(m.p); return `<li><span class="t">${link("https://huggingface.co/" + m.org + "/" + m.name, m.name)} <span class="v ${t && t <= 32 ? "ok" : t ? "maybe" : "no"}">${t ? "Runs on " + t + " GB" : "Server only"}</span></span><span class="m">${esc(m.org)} · ${m.p < 1 ? Math.round(m.p * 1000) + "M" : m.p + "B"} parameters · momentum score ${m.score}</span></li>`; }).join("") || `<li><span class="m">No sized models on the move today.</span></li>`}</ul><ul class="stats"><li><b class="num">${fmt(free.length)}</b> AI models free to use today</li><li><b class="num">${fmt(orFree.length)}</b> on OpenRouter</li><li><b class="num">${fmt(ocFree.length)}</b> inside OpenCode</li></ul></section>
<section><h2>More free calculators and guides</h2><ul class="rows">${MORE.map(([u, n, m]) => `<li><span class="t"><a href="${u}">${esc(n)}</a></span><span class="m">${esc(m)}</span></li>`).join("")}<li><span class="t"><a href="../">Live AI dashboard</a></span><span class="m">What's rising in AI right now: repos, models, papers and news</span></li></ul></section>
<script>(()=>{const K="uc-pins";let p=[];try{p=JSON.parse(localStorage.getItem(K)||"[]")}catch(e){}
function draw(){document.querySelectorAll("[data-pin]").forEach(b=>{const on=p.includes(b.dataset.pin);b.setAttribute("aria-pressed",on);b.textContent=on?"★":"☆"});
const g=document.getElementById("pinGrid");g.innerHTML="";p.forEach(s=>{const c=document.querySelector('#allGrid .tk-card[data-slug="'+s+'"]');if(c)g.appendChild(c.cloneNode(true))});document.getElementById("pinned").hidden=!p.length}
document.querySelectorAll("[data-pin]").forEach(b=>b.addEventListener("click",()=>{const s=b.dataset.pin;p=p.includes(s)?p.filter(x=>x!==s):[...p,s];try{localStorage.setItem(K,JSON.stringify(p))}catch(e){}draw()}));draw();})();</script>`;
    const qa = [["Are these AI tools free?", "Yes. Every tool is free, needs no account and runs in your browser."], ["Do the tools send anything I enter?", "No. Both tools work entirely in your browser."], ["Where does the data come from?", "Free model lists from OpenRouter and OpenCode, prices from OpenRouter, and trending models from Hugging Face, all checked every 30 minutes."]];
    out["tools"] = page({ title: "Free AI Tools: Can My Laptop Run It? and Free Model Finder", h1: "Try what's trending in AI", description: clip("Check which trending open AI models run on your machine, and find today's best free model for a job. Free, no sign-up, live data every 30 minutes.", 160), canonical: url, up: "../",
      body: body + faqHtml(qa), ld: [faq(qa), breadcrumb([["Upcurrent", SITE], ["Tools", url]])] });
  }
  // Removed tools: keep old links working with a noindexed redirect to the hub (written directly, so they stay out of the sitemap).
  for (const slug of ["token-counter", "prompt-builder"]) {
    const dir = path.join(ROOT, "tools", slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Moved to Upcurrent tools</title><meta name="robots" content="noindex, follow"><link rel="canonical" href="${TOOLS}"><meta http-equiv="refresh" content="0; url=../"></head><body><p>This tool has moved. <a href="../">See Upcurrent's tools</a>.</p></body></html>`);
  }
  return { pages: out, list: LIST };
};
