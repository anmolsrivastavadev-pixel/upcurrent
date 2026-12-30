// Upcurrent data core. Shared by the page (browser) and scripts/update-data.cjs (Node 18+).
// fetchAll() pulls the 7 public sources; build() turns raw source data into what the page renders.
(function (root) {
  const DAY = 864e5;
  const isoDay = ms => new Date(ms).toISOString().slice(0, 10);
  const fmt = n => n == null ? "—" : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "K" : String(Math.round(n));
  const comma = n => Math.round(n).toLocaleString("en-US");
  const ago = (iso, now = Date.now()) => {
    const m = (now - Date.parse(iso)) / 6e4;
    if (m < 60) return `${Math.max(1, Math.round(m))} min ago`;
    if (m < 1440) return `${Math.round(m / 60)}h ago`;
    const d = Math.round(m / 1440);
    return d === 1 ? "yesterday" : `${d} days ago`;
  };

  /* ---------- sources ---------- */
  // Never let an API key end up in an error message (errors are saved to the public data file).
  const redact = u => String(u).replace(/([?&](?:api-key|apikey|apiKey|key|token)=)[^&\s]+/gi, "$1REDACTED");
  const decode = t => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&");
  const stripHtml = t => decode(String(t || "").replace(/<[^>]+>/g, " "));
  // Minimal RSS / Atom reader: titles, links and dates only.
  function parseFeed(xml) {
    const tag = (c, n) => { const m = c.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`)); return m ? decode(m[1]).trim() : ""; };
    return xml.split(/<item[\s>]|<entry[\s>]/).slice(1).map(c => {
      const href = (c.match(/<link[^>]*href="([^"]+)"/) || [])[1];
      return { t: stripHtml(tag(c, "title")).replace(/\s+/g, " ").trim(), url: href || tag(c, "link") || tag(c, "id"), at: new Date(tag(c, "pubDate") || tag(c, "published") || tag(c, "updated") || tag(c, "dc:date") || Date.now()).toISOString() };
    }).filter(i => i.t && i.url);
  }
  const AI_WORDS = /\b(AI|A\.I\.|LLMs?|GPT|ChatGPT|OpenAI|Anthropic|Claude|Gemini|DeepMind|Copilot|machine learning|neural|chatbot|artificial intelligence|Llama|Mistral|Nvidia|agents?)\b/i;
  const FEEDS = [
    ["OpenAI", "https://openai.com/news/rss.xml"],
    ["Google DeepMind", "https://deepmind.google/blog/rss.xml"],
    ["Google Research", "https://research.google/blog/rss/"],
    ["Hugging Face", "https://huggingface.co/blog/feed.xml"],
    ["Meta AI", "https://ai.meta.com/blog/rss/"],
    ["NVIDIA", "https://blogs.nvidia.com/feed/"]
  ];
  const oneLine = (t = "") => { t = t.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim(); return t.length > 160 ? t.slice(0, 157) + "…" : t; };
  function caps(mods = [], params = []) {
    const m = (mods || []).filter(x => x !== "text");
    const out = m.length ? [m.join("/")] : [];
    if ((params || []).some(p => /reason/.test(p))) out.push("reasoning");
    if ((params || []).some(p => /tool/.test(p))) out.push("tools");
    return out;
  }

  function makeSources(opts = {}) {
    const ghHeaders = { Accept: "application/vnd.github+json", ...(opts.githubToken ? { Authorization: `Bearer ${opts.githubToken}` } : {}) };
    const ua = opts.userAgent ? { "User-Agent": opts.userAgent } : {};
    async function getText(url) {
      const r = await fetch(url, { headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*", ...ua } });
      if (!r.ok) throw new Error(redact(url) + " → " + r.status);
      return r.text();
    }
    async function getJSON(url, headers = {}) {
      const r = await fetch(url, { headers: { Accept: "application/json", ...ua, ...headers } });
      if (!r.ok) {
        let why = "";
        try { const b = await r.json(); why = b?.message || b?.error?.message || b?.errors?.[0] || ""; } catch {}
        throw new Error(`${redact(url)} → ${r.status}${why ? " " + redact(String(why)).slice(0, 160) : ""}`);
      }
      return r.json();
    }
    return {
      async github() {
        const since = isoDay(Date.now() - 30 * DAY);
        const q = `llm OR agent OR ai OR claude OR mcp OR gpt created:>${since} stars:>100`;
        const j = await getJSON(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=60`, ghHeaders);
        // Bought-star guard: real repos with hundreds of stars always get forked (lowest real ratio seen
        // Oct-Nov 2026 was ~0.9%). 300+ stars with under 0.5% forks is almost always fake stars, often a malware lure.
        return j.items.filter(x => !(x.stargazers_count >= 300 && x.forks_count / x.stargazers_count < 0.005)).map(x => ({ id: x.id, repo: x.full_name, owner: x.owner.login, name: x.name, desc: x.description || "", stars: x.stargazers_count, forks: x.forks_count, created: x.created_at, topics: x.topics || [], lang: x.language }));
      },
      async hfModels() {
        const j = await getJSON("https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=40");
        return j.map(x => ({ id: x.id || x.modelId, likes: x.likes || 0, downloads: x.downloads || 0, trending: x.trendingScore || 0, task: x.pipeline_tag || "", tags: x.tags || [], created: x.createdAt }));
      },
      async hfPapers() {
        const j = await getJSON("https://huggingface.co/api/daily_papers?limit=20");
        return j.map(x => ({ id: x.paper?.id, title: x.paper?.title || x.title, summary: x.paper?.summary || "", upvotes: x.paper?.upvotes ?? 0, at: x.publishedAt || x.paper?.publishedAt }));
      },
      async hn() {
        const since = Math.floor((Date.now() - DAY) / 1000);
        const terms = ["AI", "LLM", "GPT", "Claude", "Gemini", "OpenAI"];
        const res = await Promise.allSettled(terms.map(t => getJSON(`https://hn.algolia.com/api/v1/search?query=${t}&tags=story&numericFilters=created_at_i>${since},points>20&hitsPerPage=20`)));
        const ok = res.filter(x => x.status === "fulfilled");
        if (!ok.length) throw new Error("hn unreachable");
        const seen = new Map();
        ok.forEach(x => x.value.hits.forEach(h => seen.set(h.objectID, { src: "Hacker News", t: h.title, url: `https://news.ycombinator.com/item?id=${h.objectID}`, link: h.url || "", up: h.points, com: h.num_comments || 0, at: new Date(h.created_at_i * 1000).toISOString() })));
        return [...seen.values()];
      },
      async reddit() {
        // Browsers can't call Reddit (blocked by CORS), so this runs only in the scheduled update.
        if (typeof document !== "undefined") return null;
        // With a Reddit app (client id + secret) use the official OAuth API; otherwise the public JSON.
        const path = "/r/OpenAI+ClaudeAI+singularity+LocalLLaMA+MachineLearning/hot.json?limit=60&raw_json=1";
        let j;
        if (opts.redditId && opts.redditSecret) {
          const basic = typeof btoa === "function" ? btoa(`${opts.redditId}:${opts.redditSecret}`) : Buffer.from(`${opts.redditId}:${opts.redditSecret}`).toString("base64");
          const t = await fetch("https://www.reddit.com/api/v1/access_token", { method: "POST", headers: { ...ua, Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
          if (!t.ok) throw new Error("reddit token → " + t.status);
          const { access_token } = await t.json();
          j = await getJSON("https://oauth.reddit.com" + path, { Authorization: `Bearer ${access_token}` });
        } else {
          j = await getJSON("https://www.reddit.com" + path);
        }
        return j.data.children.map(c => c.data).filter(d => !d.stickied).map(d => ({ src: "r/" + d.subreddit, t: d.title, url: "https://www.reddit.com" + d.permalink, up: d.ups, com: d.num_comments, at: new Date(d.created_utc * 1000).toISOString() }));
      },
      async bluesky() {
        // Bluesky search refuses browser requests (CORS), so this runs only in the scheduled update.
        if (typeof document !== "undefined") return null;
        // Bluesky's public search API needs no key.
        const since = new Date(Date.now() - DAY).toISOString();
        const terms = ["LLM", "Claude", "OpenAI", "Gemini", "AI agents"];
        // With a Bluesky app password, search as that account; otherwise use the public endpoint.
        let host = "https://public.api.bsky.app", auth = {};
        if (opts.bskyHandle && opts.bskyPassword) {
          const r = await fetch("https://bsky.social/xrpc/com.atproto.server.createSession", { method: "POST", headers: { ...ua, "Content-Type": "application/json" }, body: JSON.stringify({ identifier: opts.bskyHandle, password: opts.bskyPassword }) });
          if (!r.ok) throw new Error("bluesky login → " + r.status);
          host = "https://bsky.social"; auth = { Authorization: `Bearer ${(await r.json()).accessJwt}` };
        }
        const res = await Promise.allSettled(terms.map(t => getJSON(`${host}/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(t)}&sort=top&lang=en&since=${since}&limit=25`, auth)));
        const ok = res.filter(x => x.status === "fulfilled");
        if (!ok.length) throw new Error(String(res[0]?.reason?.message || "bluesky unreachable"));
        const seen = new Map();
        ok.forEach(x => (x.value.posts || []).forEach(p => seen.set(p.uri, {
          src: "Bluesky", t: oneLine(p.record?.text), url: `https://bsky.app/profile/${p.author.handle}/post/${p.uri.split("/").pop()}`,
          up: p.likeCount || 0, com: p.replyCount || 0, at: p.record?.createdAt || p.indexedAt
        })));
        return [...seen.values()].filter(p => p.t);
      },
      async x() {
        // X's API is paid; this only runs when an X_BEARER_TOKEN is configured.
        if (!opts.xToken) return null;
        const q = '(LLM OR "AI agent" OR Claude OR ChatGPT OR Gemini OR "open source model") -is:retweet -is:reply lang:en';
        const j = await getJSON(`https://api.x.com/2/tweets/search/recent?query=${encodeURIComponent(q)}&sort_order=relevancy&max_results=50&tweet.fields=public_metrics,created_at&expansions=author_id&user.fields=username`, { Authorization: `Bearer ${opts.xToken}` });
        const users = Object.fromEntries((j.includes?.users || []).map(u => [u.id, u.username]));
        return (j.data || []).map(t => ({
          src: "X", t: oneLine(t.text), url: `https://x.com/${users[t.author_id] || "i"}/status/${t.id}`,
          up: t.public_metrics?.like_count || 0, com: t.public_metrics?.reply_count || 0, at: t.created_at
        }));
      },
      async blogs() {
        // Official AI lab blogs. Each feed fails on its own without sinking the rest.
        // Anthropic publishes no RSS feed, so its public newsroom page is read for date, title and link.
        const anthropic = () => getText("https://www.anthropic.com/news").then(h => {
          const re = /<time>([^<]+)<\/time>[\s\S]{0,400}?href="([^"]+)"[^>]*>\s*<h\d[^>]*>([^<]+)<\/h\d>/g, out = new Map();
          for (let m; (m = re.exec(h));) {
            const url = new URL(m[2], "https://www.anthropic.com").href, at = new Date(m[1]);
            if (!out.has(url) && !isNaN(at)) out.set(url, { t: stripHtml(m[3]).replace(/&#x27;/g, "'").replace(/&amp;/g, "&").trim(), url, at: at.toISOString(), src: "Anthropic", kind: "Lab blog" });
          }
          if (!out.size) throw new Error("anthropic newsroom layout changed");
          return [...out.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
        });
        const res = await Promise.allSettled([...FEEDS.map(([name, url]) => getText(url).then(x => parseFeed(x).slice(0, 8).map(i => ({ ...i, src: name, kind: "Lab blog" })))), anthropic()]);
        const ok = res.filter(r => r.status === "fulfilled").flatMap(r => r.value);
        if (!ok.length) throw new Error("no lab blog feed answered");
        return ok;
      },
      async techmeme() {
        return parseFeed(await getText("https://www.techmeme.com/feed.xml")).filter(i => AI_WORDS.test(i.t)).map(i => ({ ...i, t: i.t.replace(/\s*\([^)]*\)\s*$/, ""), src: "Techmeme", kind: "News" }));
      },
      async lobsters() {
        const j = await getJSON("https://lobste.rs/t/ai.json");
        return j.map(x => ({ src: "Lobsters", t: x.title, url: x.comments_url || x.short_id_url, link: x.url || "", up: x.score || 0, com: x.comment_count || 0, at: x.created_at }));
      },
      async dev() {
        const j = await getJSON("https://dev.to/api/articles?tag=ai&top=2&per_page=30");
        return j.map(x => ({ src: "DEV", t: x.title, url: x.url, up: x.positive_reactions_count || 0, com: x.comments_count || 0, at: x.published_at }));
      },
      async mastodon() {
        const tags = ["llm", "ai", "generativeai"];
        const res = await Promise.allSettled(tags.map(t => getJSON(`https://mastodon.social/api/v1/timelines/tag/${t}?limit=40`)));
        const ok = res.filter(r => r.status === "fulfilled").flatMap(r => r.value);
        if (!ok.length) throw new Error("mastodon unreachable");
        const seen = new Map();
        ok.filter(x => !x.reblog && (x.favourites_count || 0) >= 3).forEach(x => seen.set(x.url, { src: "Mastodon", t: oneLine(stripHtml(x.content)), url: x.url, up: x.favourites_count || 0, com: x.replies_count || 0, at: x.created_at }));
        return [...seen.values()].filter(x => x.t);
      },
      async arxiv() {
        const x = await getText("https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=25");
        return parseFeed(x).filter(i => /arxiv\.org\/abs/.test(i.url)).map(i => ({ ...i, src: "arXiv" }));
      },
      async guardian() {
        if (!opts.keys?.guardian) return null;
        const j = await getJSON(`https://content.guardianapis.com/search?tag=technology/artificialintelligenceai&order-by=newest&page-size=20&api-key=${opts.keys.guardian}`);
        return j.response.results.map(r => ({ t: r.webTitle, url: r.webUrl, at: r.webPublicationDate, src: "The Guardian", kind: "News" }));
      },
      async gnews() {
        if (!opts.keys?.gnews) return null;
        const j = await getJSON(`https://gnews.io/api/v4/search?q=%22artificial%20intelligence%22%20OR%20OpenAI%20OR%20LLM&lang=en&max=20&sortby=publishedAt`, { "X-Api-Key": opts.keys.gnews });
        return j.articles.map(a => ({ t: a.title, url: a.url, at: a.publishedAt, src: a.source?.name || "GNews", kind: "News" }));
      },
      async youtube() {
        if (!opts.keys?.youtube) return null;
        const after = new Date(Date.now() - 3 * DAY).toISOString();
        const j = await getJSON(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=viewCount&q=AI%20news%7CLLM%7COpenAI%7CClaude&relevanceLanguage=en&publishedAfter=${after}&maxResults=15&key=${opts.keys.youtube}`);
        return j.items.map(v => ({ t: decode(v.snippet.title), url: `https://www.youtube.com/watch?v=${v.id.videoId}`, at: v.snippet.publishedAt, src: v.snippet.channelTitle, kind: "Video" }));
      },
      async producthunt() {
        if (!opts.keys?.producthunt) return null;
        const after = new Date(Date.now() - 2 * DAY).toISOString();
        const query = `{ posts(order: VOTES, topic: "artificial-intelligence", postedAfter: "${after}", first: 20) { edges { node { name tagline votesCount commentsCount url createdAt } } } }`;
        const r = await fetch("https://api.producthunt.com/v2/api/graphql", { method: "POST", headers: { ...ua, "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${opts.keys.producthunt}` }, body: JSON.stringify({ query }) });
        if (!r.ok) throw new Error("producthunt → " + r.status);
        return ((await r.json()).data?.posts?.edges || []).map(e => e.node).map(n => ({ name: n.name, tagline: n.tagline, votes: n.votesCount, comments: n.commentsCount, url: n.url, at: n.createdAt }));
      },
      async openrouter() {
        const j = await getJSON("https://openrouter.ai/api/v1/models");
        // OpenRouter's "programming" category: the models most used for code on OpenRouter (paid ids, no ":free").
        let prog = new Set();
        try { prog = new Set((await getJSON("https://openrouter.ai/api/v1/models?category=programming")).data.map(m => m.id)); } catch {}
        return j.data.filter(m => m.id.endsWith(":free") || (Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0 && !m.id.startsWith("openrouter/auto")))
          .map(m => ({ name: m.name.replace(/\s*\(free\)\s*$/i, "").replace(/^[^:]+:\s*/, ""), prov: "OpenRouter", ctx: m.context_length, at: new Date((m.created || 0) * 1000).toISOString(), url: `https://openrouter.ai/${m.id}`, caps: caps(m.architecture?.input_modalities, m.supported_parameters),
            coding: codingWhy({ prov: "OpenRouter", name: m.name, desc: m.description, tools: (m.supported_parameters || []).includes("tools"), popular: prog.has(m.id.replace(/:free$/, "")) }) }));
      },
      async zen() {
        const j = await getJSON("https://opencode.ai/zen/v1/models");
        return (j.data || j).filter(m => /free/i.test(m.id) || Number(m.pricing?.prompt ?? m.cost?.input ?? 1) === 0)
          .map(m => ({ name: m.name || m.id.replace(/-free$/i, ""), prov: "OpenCode Zen", ctx: m.context_length || m.limit?.context || null, at: new Date((m.created || 0) * 1000).toISOString(), caps: caps(m.modalities?.input || m.architecture?.input_modalities, m.supported_parameters || [m.reasoning && "reasoning", (m.tool_call || m.capabilities?.tools?.supported) && "tools"].filter(Boolean)),
            coding: codingWhy({ prov: "OpenCode Zen", name: m.name || m.id, desc: m.description, tools: !!(m.tool_call || m.capabilities?.tools?.supported || (m.supported_parameters || []).includes("tools")) }) }));
      },
      async contributors(repos) {
        const c = await Promise.allSettled(repos.map(repo => fetch(`https://api.github.com/repos/${repo}/contributors?per_page=1&anon=1`, { headers: { ...ua, ...ghHeaders } })
          .then(r => { const m = (r.headers.get("link") || "").match(/[?&]page=(\d+)>; rel="last"/); return r.ok ? (m ? +m[1] : 1) : null; })));
        return Object.fromEntries(repos.map((repo, i) => [repo, c[i].status === "fulfilled" ? c[i].value : null]));
      }
    };
  }
  /* ---------- free models: "good for coding" and rate limits ---------- */
  // A free model is tagged "good for coding" only for a reason that can be checked, given as the tag's tooltip.
  // Every one needs tool calling, which coding agents depend on.
  const CODE_NAME = /(^|[^a-z])(cod(e|er|ing|estral)|devstral|swe|programming)([^a-z]|$)/i;
  function codingWhy({ prov, name = "", desc = "", tools, popular }) {
    if (!tools) return null;
    if (CODE_NAME.test(name)) return "Built for code (it says so in its name)";
    if (popular) return "Its paid version is one of the most-used programming models on OpenRouter";
    if (prov === "OpenCode Zen") return "Free inside OpenCode, a coding agent, and supports tool calling";
    if (/\bcod(e|ing)\b|software engineer|agentic coding/i.test(desc || "")) return "Its maker describes it as a coding model";
    return null;
  }
  // Published limits for free models, checked 30 December 2026. OpenRouter: openrouter.ai/docs/api/reference/limits.
  // OpenCode doesn't publish a number for its free models, so the page says that instead of guessing.
  const FREE_LIMITS = {
    "OpenRouter": { short: "Limit: 20/min · 50/day", text: "20 requests a minute and 50 a day, or 1,000 a day once you have bought at least 10 credits", src: "https://openrouter.ai/docs/api/reference/limits" },
    "OpenCode Zen": { short: "Rate limit not published", text: "OpenCode doesn't publish a rate limit for its free models, and they only work inside the OpenCode app", src: "https://opencode.ai/docs/zen/" }
  };
  const freeLimit = prov => FREE_LIMITS[prov] || null;

  const SOURCE_NAMES = ["github", "hfModels", "hfPapers", "arxiv", "producthunt", "hn", "reddit", "bluesky", "x", "lobsters", "dev", "mastodon", "blogs", "techmeme", "guardian", "gnews", "youtube", "openrouter", "zen"];
  // Sources that only run when their key is configured.
  const KEYED = { x: o => o.xToken, guardian: o => o.keys?.guardian, gnews: o => o.keys?.gnews, youtube: o => o.keys?.youtube, producthunt: o => o.keys?.producthunt };

  // Returns { raw, errors }. A source that fails or returns nothing is null in raw.
  async function fetchAll(opts = {}) {
    const S = makeSources(opts);
    const settled = await Promise.allSettled(SOURCE_NAMES.map(n => S[n]()));
    const raw = {}, errors = {};
    SOURCE_NAMES.forEach((n, i) => {
      const s = settled[i];
      raw[n] = s.status === "fulfilled" && s.value?.length ? s.value : null;
      if (!raw[n]) errors[n] = s.status === "rejected" ? String(s.reason?.message || s.reason) : "empty response";
    });
    raw.off = Object.keys(KEYED).filter(n => !KEYED[n](opts));
    raw.off.forEach(n => delete errors[n]);
    if (raw.github) raw.contrib = await S.contributors(raw.github.slice(0, 12).map(g => g.repo));
    return { raw, errors };
  }

  /* ---------- history: earlier readings, for real growth numbers ---------- */
  function updateHistory(hist = {}, raw, now = Date.now()) {
    hist = { ...hist };
    const put = (k, v) => { const p = hist[k]; if (!p || now - p.ts > 20 * 36e5) hist[k] = { v, ts: now }; };
    (raw.github || []).forEach(g => put("gh:" + g.repo, g.stars));
    (raw.hfModels || []).forEach(m => put("hf:" + m.id, m.downloads));
    for (const k in hist) if (now - hist[k].ts > 7 * DAY) delete hist[k];
    return hist;
  }


  /* ---------- breakouts: the same thing showing up on several sources at once ---------- */
  const BREAKOUT_MIN = 3;
  // Versioned model and product names, e.g. "GPT-6.1", "Qwen3.8", "Gemini 4", "DeepSeek-V4.1".
  const VERSIONED = /\b(gpt|qwen|gemini|gemma|claude (?:opus|sonnet|haiku|fable)|opus|sonnet|haiku|fable|deepseek|llama|mistral|grok|kimi|glm|phi|minimax|nemotron|sora|veo|imagen|flux|kling|mimo|longcat)[ -]?(v?\d+(?:\.\d+)?)(?!\.\d)\b/gi;
  // Names too common to match on their own.
  const COMMON = new Set("agent agents agentic model models claude openai gemini chat studio magic skill skills tools coder code python search browser memory local cloud react voice image video vision research paper notes awesome open-source opensource llama qwen deepseek mistral anthropic google nvidia apple meta microsoft amazon github hugging face".split(" "));
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const SOURCE_LABEL = { github: "GitHub", hfModels: "Hugging Face", hfPapers: "HF Papers", arxiv: "arXiv", producthunt: "Product Hunt", youtube: "YouTube" };
  function mentions(raw, now) {
    const fresh = r => !r.at || now - Date.parse(r.at) < 3 * DAY;
    const out = [];
    const add = (name, label, rows, text) => (rows || []).filter(fresh).forEach(r => out.push({ name, src: label(r), t: r.t || r.title || r.name || r.repo || r.id, title: String(r.title || r.t || r.name || "").toLowerCase(), url: r.url || (name === "github" ? `https://github.com/${r.repo}` : name === "hfModels" ? `https://huggingface.co/${r.id}` : name === "hfPapers" ? `https://huggingface.co/papers/${r.id}` : ""), text: text(r).toLowerCase() }));
    for (const n of ["hn", "reddit", "bluesky", "x", "lobsters", "dev", "mastodon"]) add(n, r => n === "reddit" ? "Reddit" : r.src, raw[n], r => `${r.t} ${r.link || ""}`);
    for (const n of ["blogs", "techmeme", "guardian", "gnews", "youtube", "arxiv"]) add(n, r => SOURCE_LABEL[n] || (n === "blogs" ? r.src + " blog" : r.src), raw[n], r => `${r.t} ${r.url}`);
    add("producthunt", () => "Product Hunt", raw.producthunt, r => `${r.name} ${r.tagline} ${r.url}`);
    add("github", () => "GitHub", (raw.github || []).map(r => ({ ...r, at: undefined, t: r.repo, title: `${r.repo} ${r.desc}` })), r => `${r.repo} ${r.desc}`);
    add("hfModels", () => "Hugging Face", (raw.hfModels || []).map(r => ({ ...r, at: undefined })), r => r.id);
    add("hfPapers", () => "HF Papers", raw.hfPapers, r => `${r.title} arxiv.org/abs/${r.id}`);
    return out;
  }
  // Every named thing seen on more than one source in the last three days, with the sources that named it.
  function entities(raw, now = Date.now()) {
    const M = mentions(raw, now);
    const ents = new Map();
    const ent = (key, label) => { if (!ents.has(key)) ents.set(key, { key, label, by: new Map() }); return ents.get(key); };
    // 1. Versioned model names, anywhere in any source.
    M.forEach(m => { for (const x of m.title.matchAll(VERSIONED)) {
      const fam = x[1].replace(/^claude /, ""), ver = x[2].replace(/^v/, "");
      const e = ent(`${fam} ${ver}`, `${fam.replace(/^gpt$/, "GPT").replace(/^glm$/, "GLM").replace(/^\w/, c => c.toUpperCase())}${fam === "gpt" || fam === "glm" ? "-" : " "}${ver}`);
      if (!e.by.has(m.src)) e.by.set(m.src, m);
    } });
    // 2. Trending repos, models and launches, matched by link or by a distinctive name.
    const items = [
      ...(raw.github || []).map(g => ({ label: g.name, own: "GitHub", url: `github.com/${g.repo}`.toLowerCase() })),
      ...(raw.hfModels || []).map(m => ({ label: m.id.split("/").pop(), own: "Hugging Face", url: `huggingface.co/${m.id}`.toLowerCase() })),
      ...(raw.producthunt || []).map(p => ({ label: p.name, own: "Product Hunt" }))
    ];
    items.forEach(it => {
      const nm = it.label.toLowerCase();
      const byName = nm.length >= 5 && /[a-z]/.test(nm) && !COMMON.has(nm) && new RegExp(`(^|[^a-z0-9])${reEsc(nm)}($|[^a-z0-9])`);
      const hits = M.filter(m => m.src !== it.own && ((it.url && m.text.includes(it.url)) || (byName && byName.test(m.text))));
      if (!hits.length) return;
      const e = ent(nm, it.label);
      e.by.set(it.own, M.find(m => m.src === it.own && (m.text.includes(it.url || "\0") || m.text.includes(nm))) || { src: it.own, t: it.label, url: it.url ? "https://" + it.url : "" });
      hits.forEach(m => { if (!e.by.has(m.src)) e.by.set(m.src, m); });
    });
    return [...ents.values()];
  }
  // Things named on BREAKOUT_MIN or more separate sources in the last three days.
  function findBreakouts(raw, now = Date.now()) {
    return entities(raw, now).filter(e => e.by.size >= BREAKOUT_MIN)
      .map(e => ({ key: e.key, label: e.label, n: e.by.size, sources: [...e.by.values()].map(m => ({ src: m.src, t: m.t, url: m.url })) }))
      .sort((a, b) => b.n - a.n).slice(0, 8);
  }


  /* ---------- hype check: how much something is talked about vs how much it is used ---------- */
  // "Talk" is news, lab blogs, videos and discussion threads; GitHub, Hugging Face and paper lists are where use shows up.
  const NOT_TALK = new Set(["GitHub", "Hugging Face", "HF Papers", "arXiv", "Product Hunt"]);
  function hypeCheck(raw, ghRows, models, now = Date.now()) {
    const ents = new Map(entities(raw, now).map(e => [e.key, e]));
    const talkOf = key => { const e = ents.get(key); return e ? [...e.by.values()].filter(m => !NOT_TALK.has(m.src)).map(m => ({ src: m.src, t: m.t, url: m.url })) : []; };
    const rank = arr => { const s = [...arr].sort((a, b) => a - b); return v => s.length < 2 ? 1 : s.lastIndexOf(v) / (s.length - 1); };
    const ghR = rank(ghRows.map(g => g.d24)), hfR = rank(models.map(m => m.dl || 0));
    const rows = [
      ...ghRows.map(g => ({ name: g.name, url: `https://github.com/${g.repo}`, from: "GitHub", use: g.d24, useLabel: `${g.est ? "~" : "+"}${comma(g.d24)} stars/day`, usePct: ghR(g.d24), talk: talkOf(g.name.toLowerCase()) })),
      ...models.map(m => ({ name: m.name, url: `https://huggingface.co/${m.org}/${m.name}`, from: "Hugging Face", use: m.dl, useLabel: `${fmt(m.dl)} downloads`, usePct: hfR(m.dl || 0), talk: talkOf(m.name.toLowerCase()) })),
      // Model names in the news (e.g. "Gemini 4") rarely have public usage numbers.
      ...[...ents.values()].filter(e => /\d/.test(e.key) && !ghRows.some(g => g.name.toLowerCase() === e.key) && !models.some(m => m.name.toLowerCase() === e.key))
        .map(e => ({ name: e.label, url: null, from: null, use: null, useLabel: "No public numbers", usePct: null, talk: talkOf(e.key) })).filter(r => r.talk.length >= 2)
    ].map(r => ({ ...r, buzz: r.talk.length,
      verdict: r.use == null ? "Talk only, no public usage numbers" : r.talk.length && r.usePct >= 0.5 ? "The hype matches real use" : r.talk.length ? "More talk than use" : "Used a lot, hardly talked about" }));
    const talked = rows.filter(r => r.buzz > 0).sort((a, b) => b.buzz - a.buzz);
    const quiet = rows.filter(r => r.buzz === 0 && r.usePct >= 0.85).sort((a, b) => b.usePct - a.usePct).slice(0, 3);
    return [...talked.slice(0, 6), ...quiet];
  }

  /* ---------- receipts: what Upcurrent was tracking before it hit a milestone ---------- */
  const MILESTONES = { stars: [1e3, 2.5e3, 5e3, 1e4, 2.5e4, 5e4, 1e5], downloads: [1e4, 1e5, 1e6, 1e7] };
  // Keeps, per repo or model, when Upcurrent first saw it and when it later passed each milestone.
  // [[oldRepo, newRepo]] for every repo in this fetch whose GitHub id was last seen under another name.
  function ghMoves(sp, raw) {
    const ids = (sp && sp.ids) || {};
    return (raw.github || []).filter(g => g.id != null && ids[g.id] && ids[g.id].toLowerCase() !== g.repo.toLowerCase()).map(g => [ids[g.id], g.repo]);
  }
  // Moves the 24h star history of moved repos to their new key, so "+N in 24h" keeps working after a rename.
  function moveHistory(hist, moves) {
    hist = { ...hist };
    for (const [from, to] of moves) { if (hist["gh:" + from] && !hist["gh:" + to]) hist["gh:" + to] = hist["gh:" + from]; delete hist["gh:" + from]; }
    return hist;
  }
  function updateSpotted(sp = {}, raw, now = Date.now(), { stale = [] } = {}) {
    const iso = new Date(now).toISOString();
    const items = { ...(sp.items || {}) }, breakouts = { ...(sp.breakouts || {}) };
    const track = (key, name, url, kind, v) => {
      if (v == null) return;
      const p = items[key];
      if (!p) { items[key] = { name, url, kind, first: iso, firstV: v, v, at: iso, hits: [] }; return; }
      const hits = [...p.hits];
      MILESTONES[kind].forEach(m => { if (p.firstV < m && v >= m && !hits.some(h => h.m === m)) hits.push({ m, at: iso }); });
      items[key] = { ...p, v: Math.max(p.v, v), at: iso, hits };
    };
    // Renamed or moved repos: GitHub's numeric repo id never changes, so a known id under a new owner/name
    // carries its "first spotted" record over, with the old name kept in "formerly". Only catches moves
    // after ids started being saved (30 Dec 2026).
    const ids = { ...(sp.ids || {}) }, moved = { ...(sp.moved || {}) };
    for (const [from, to] of ghMoves(sp, raw)) {
      const ok = "gh:" + from, nk = "gh:" + to;
      if (items[ok] && !items[nk]) items[nk] = { ...items[ok], name: to, url: `https://github.com/${to}`, formerly: [...(items[ok].formerly || []), from] };
      delete items[ok];
      moved[from] = { to, at: iso };
    }
    (raw.github || []).forEach(g => { if (g.id != null) ids[g.id] = g.repo; });
    (raw.github || []).forEach(g => track("gh:" + g.repo, g.repo, `https://github.com/${g.repo}`, "stars", g.stars));
    (raw.hfModels || []).forEach(m => track("hf:" + m.id, m.id, `https://huggingface.co/${m.id}`, "downloads", m.downloads));
    findBreakouts(raw, now).forEach(b => { const p = breakouts[b.key]; breakouts[b.key] = { label: b.label, first: p ? p.first : iso, last: iso, max: Math.max(p ? p.max : 0, b.n) }; });
    for (const k in items) { const it = items[k], lastHit = it.hits.length ? Date.parse(it.hits[it.hits.length - 1].at) : 0; if (now - Date.parse(it.at) > 14 * DAY && now - lastHit > 60 * DAY) delete items[k]; }
    for (const k in breakouts) if (now - Date.parse(breakouts[k].last) > 14 * DAY) delete breakouts[k];
    for (const id in ids) if (!items["gh:" + ids[id]]) delete ids[id];
    for (const k in moved) if (now - Date.parse(moved[k].at) > 180 * DAY) delete moved[k];
    return { since: sp.since || iso, items, breakouts, ids, moved, free: updateFree(sp.free, raw, now, stale) };
  }
  /* ---------- free models watch: which zero-cost models appeared or disappeared ---------- */
  const freeKey = f => `${f.prov}|${f.url || f.name}`;
  // A model counts as removed after it is missing from two fresh fetches in a row, so one flaky answer doesn't count.
  function updateFree(fr, raw, now = Date.now(), stale = []) {
    const iso = new Date(now).toISOString();
    const first = !fr;
    fr = fr || { since: iso, models: {}, events: [] };
    const models = { ...fr.models }, events = [...fr.events];
    for (const [src, prov] of [["openrouter", "OpenRouter"], ["zen", "OpenCode Zen"]]) {
      if (!raw[src] || stale.includes(src)) continue; // only judge a provider from a fresh answer
      const seen = new Set();
      raw[src].forEach(f => {
        const k = freeKey(f); seen.add(k);
        const p = models[k];
        if (!p || p.gone) { if (!first && (!p || p.gone)) events.push({ type: "added", name: f.name, prov, url: f.url || null, at: iso }); models[k] = { name: f.name, prov, url: f.url || null, first: p ? p.first : iso, last: iso, miss: 0 }; }
        else models[k] = { ...p, last: iso, miss: 0 };
      });
      for (const k in models) {
        const m = models[k];
        if (m.prov !== prov || seen.has(k) || m.gone) continue;
        const miss = (m.miss || 0) + 1;
        models[k] = { ...m, miss, gone: miss >= 2 ? iso : undefined };
        if (miss >= 2) events.push({ type: "removed", name: m.name, prov, url: m.url, at: iso });
      }
    }
    for (const k in models) if (models[k].gone && now - Date.parse(models[k].gone) > 30 * DAY) delete models[k];
    return { since: fr.since, models, events: events.filter(e => now - Date.parse(e.at) < 30 * DAY).slice(-300) };
  }

  // The latest milestone each item passed after Upcurrent started tracking it, newest first.
  function receipts(sp, now = Date.now(), minLeadHours = 6) {
    return Object.values((sp && sp.items) || {}).flatMap(it => it.hits.slice(-1).map(h => ({ name: it.name, url: it.url, kind: it.kind, first: it.first, firstV: it.firstV, m: h.m, at: h.at, lead: (Date.parse(h.at) - Date.parse(it.first)) / 36e5 })))
      .filter(r => r.lead >= minLeadHours && now - Date.parse(r.at) < 30 * DAY)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8);
  }

  /* ---------- turning raw sources into the dashboard ---------- */
  function category(text, task = "") {
    const t = (text + " " + task).toLowerCase();
    if (/robot|embodied|humanoid/.test(t)) return "Robotics";
    if (/\bagent|mcp\b|claude code|codex|autonomous|multi-agent|skills?\b/.test(t)) return "Agents";
    if (/coder|coding|\bcode\b|ide\b|copilot|programming/.test(t)) return "Coding";
    if (/inference|serving|vllm|llama\.cpp|kernel|gpu|cuda|runtime|deploy|quantiz/.test(t)) return "Infrastructure";
    if (/vision|image|video|diffusion|segment|detection|ocr|text-to-image|image-to|3d|visual/.test(t)) return "Vision";
    if (/llm|language model|gguf|instruct|chat|text-generation|reasoning|\bgpt\b|qwen|llama|mistral/.test(t)) return "LLMs";
    return "Tools";
  }
  // Momentum score parts, in words, for the "why this score" note: 45 to start, the rest from real numbers.
  const SPIKE_DAYS = 2;
  const ageTxt = d => d < 1 ? `${Math.max(1, Math.round(d * 24))} hours` : `${Math.round(d)} day${Math.round(d) === 1 ? "" : "s"}`;
  const scoreWhy = (score, parts, cap = 99) => ["45: every item starts at 45", ...parts.filter(Boolean), score >= cap && `Capped at ${cap}`].filter(Boolean);
  const than = (pct, word, of) => pct >= 0.995 ? `the top of ${of}` : `${word} ${Math.round(pct * 100)}% of ${of}`;
  const pctRank = arr => { const s = [...arr].sort((a, b) => a - b); return v => arr.length < 2 ? 1 : s.indexOf(v) / (s.length - 1); };
  const license = tags => { const l = (tags.find(t => t.startsWith("license:")) || "").slice(8); return !l ? "Open weights" : /apache|mit|bsd|gpl|cc-by|openrail|mpl/.test(l) ? "Open source" : "Open weights"; };

  // fallback: the snapshot sections to use for any source that did not answer
  function build(raw, { win = "24h", hist = {}, spotted = null, now = Date.now(), fetchedAt = new Date(now).toISOString(), fallback }) {
    const prev = id => hist[id];
    const winDays = win === "7d" ? 7 : win === "30d" ? 30 : 1;
    const off = raw.off || (raw.xOff ? ["x"] : []);
    const counted = SOURCE_NAMES.filter(n => !off.includes(n) || raw[n]);
    const live = counted.filter(n => raw[n]).length;
    const items = [];

    const gh = raw.github || [];
    // Speed = stars per day since the repo was created. A repo under 2 days old is averaged over 2 days,
    // so one viral day on a brand new repo doesn't outrank repos that have kept climbing for days (SPIKE_DAYS).
    const ghVel = gh.map(g => g.stars / Math.max(SPIKE_DAYS, (now - Date.parse(g.created)) / DAY));
    const ghPct = pctRank(ghVel);
    const ghRows = gh.map((g, i) => {
      const age = (now - Date.parse(g.created)) / DAY;
      const p = prev("gh:" + g.repo);
      const hrs = p ? (now - p.ts) / 36e5 : 0;
      const grow = p && hrs >= 6 && p.v > 0 ? Math.round((g.stars - p.v) / p.v * 100 * Math.min(1, 24 / hrs)) : null;
      const d24 = p && hrs >= 6 ? Math.round((g.stars - p.v) * 24 / hrs) : Math.round(g.stars / Math.max(0.5, age));
      const rank = 45 * ghPct(ghVel[i]), fresh = Math.max(0, 9 - age);
      const score = Math.min(99, Math.round(45 + rank + fresh));
      const why = scoreWhy(score, [`+${Math.round(rank)}: gaining about ${comma(Math.round(ghVel[i]))} stars a day since it was created, ${than(ghPct(ghVel[i]), "faster than", `the ${gh.length} new AI repos tracked today`)}`,
        fresh >= 0.5 && `+${Math.round(fresh)}: it is ${ageTxt(age)} old (anything under 9 days old gets up to +9)`,
        age < SPIKE_DAYS && `Under ${SPIKE_DAYS} days old, so its stars are averaged over ${SPIKE_DAYS} days to soften a one-day spike`]);
      return { ...g, d24, est: !(p && hrs >= 6), grow, score, why, age, formerly: (spotted?.items?.["gh:" + g.repo]?.formerly || []).slice(-1)[0] || null, cat: category(g.desc + " " + g.topics.join(" ") + " " + g.name) };
    }).filter(g => win !== "24h" || g.age <= 7);
    ghRows.forEach(g => items.push({ name: g.name, owner: g.owner, src: "gh", cat: g.cat, score: g.score, why: g.why, formerly: g.formerly, grow: g.grow, desc: g.desc, meta: [`★ ${comma(g.stars)}`, `${g.est ? "~" : "+"}${comma(g.d24)} in 24h`, `Created ${ago(g.created, now)}`], at: g.created }));

    const hf = (raw.hfModels || []).filter(m => (now - Date.parse(m.created)) / DAY <= Math.max(winDays, 30) * 2);
    const hfPct = pctRank(hf.map(m => m.trending));
    const models = hf.map(m => {
      const [org, ...rest] = m.id.split("/"); const name = rest.join("/") || org;
      const p = prev("hf:" + m.id); const hrs = p ? (now - p.ts) / 36e5 : 0;
      const grow = p && hrs >= 6 && p.v > 0 ? Math.round((m.downloads - p.v) / p.v * 100) : null;
      const age = (now - Date.parse(m.created)) / DAY;
      const size = (m.id.match(/(\d+(?:\.\d+)?[BM])\b/i) || [])[1];
      const rank = 45 * hfPct(m.trending), fresh = Math.max(0, 9 - age), score = Math.min(99, Math.round(45 + rank + fresh));
      const why = scoreWhy(score, [`+${Math.round(rank)}: its Hugging Face trending score (${comma(Math.round(m.trending))}) is ${than(hfPct(m.trending), "higher than", `the ${hf.length} trending models tracked today`)}`,
        fresh >= 0.5 && `+${Math.round(fresh)}: it is ${ageTxt(age)} old (anything under 9 days old gets up to +9)`]);
      return { name, org, size, lic: license(m.tags), at: m.created, dl: m.downloads, grow, score, why, cat: category(name + " " + m.tags.join(" "), m.task), likes: m.likes };
    }).sort((a, b) => b.score - a.score);
    models.forEach(m => items.push({ name: m.name, owner: m.org, src: "hf", cat: m.cat, score: m.score, why: m.why, grow: m.grow, desc: `${m.cat === "Vision" ? "Vision" : "Model"} on Hugging Face · ${m.lic.toLowerCase()} · ♥ ${fmt(m.likes)}`, meta: [`${fmt(m.dl)} downloads`, `Released ${ago(m.at, now)}`], at: m.at }));

    const papers = raw.hfPapers || [];
    const ppPct = pctRank(papers.map(p => p.upvotes));
    papers.forEach(p => items.push({ name: p.title, owner: "Paper", src: "paper", url: `https://huggingface.co/papers/${p.id}`, cat: "Research", score: Math.min(95, Math.round(45 + 40 * ppPct(p.upvotes))), why: scoreWhy(Math.min(95, Math.round(45 + 40 * ppPct(p.upvotes))), [`+${Math.round(40 * ppPct(p.upvotes))}: ${comma(p.upvotes)} upvotes, ${than(ppPct(p.upvotes), "more than", `today's ${papers.length} Hugging Face papers`)}`], 95), grow: null, desc: p.summary.split(/(?<=\.)\s/)[0] || "", meta: [`▲ ${p.upvotes} upvotes`, "Hugging Face Papers"], at: p.at }));

    const ph = raw.producthunt || [];
    const phPct = pctRank(ph.map(p => p.votes));
    ph.forEach(p => items.push({ name: p.name, owner: "Product Hunt", src: "ph", url: p.url, cat: category(p.name + " " + p.tagline), score: Math.min(95, Math.round(45 + 40 * phPct(p.votes))), why: scoreWhy(Math.min(95, Math.round(45 + 40 * phPct(p.votes))), [`+${Math.round(40 * phPct(p.votes))}: ${comma(p.votes)} votes, ${than(phPct(p.votes), "more than", `today's ${ph.length} Product Hunt launches`)}`], 95), grow: null, desc: p.tagline, meta: [`▲ ${comma(p.votes)} votes`, `${p.comments} comments`, `Launched ${ago(p.at, now)}`], at: p.at }));

    const S = fallback;
    const breakouts = findBreakouts(raw, now).map(b => ({ ...b, since: spotted?.breakouts?.[b.key]?.first || null }));
    const boBy = new Map(breakouts.map(b => [b.key, b.n]));
    const rising = items.length ? items.sort((a, b) => b.score - a.score).slice(0, 10).map(it => ({ ...it, breakout: boBy.get(it.name.toLowerCase()) || null })) : S.rising;
    const activity = items.length ? items.reduce((a, it) => (a[it.cat] = (a[it.cat] || 0) + 1, a), {}) : S.activity;

    const disc = [...(raw.reddit || []), ...(raw.hn || []), ...(raw.bluesky || []), ...(raw.x || []), ...(raw.lobsters || []), ...(raw.dev || []), ...(raw.mastodon || [])].map(d => ({ ...d, vel: d.up / Math.max(1, (now - Date.parse(d.at)) / 36e5) }));
    const discussions = disc.length ? disc.sort((a, b) => b.vel - a.vel).slice(0, 6) : S.discussions;

    const free = [...(raw.zen || []), ...(raw.openrouter || [])].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const freeCounts = { zen: raw.zen ? raw.zen.length : S.freeCounts.zen, or: raw.openrouter ? raw.openrouter.length : S.freeCounts.or };
    const freeRows = raw.zen && raw.openrouter ? free : free.length ? [...free, ...S.free.filter(f => !(raw.zen && f.prov === "OpenCode Zen") && !(raw.openrouter && f.prov === "OpenRouter"))].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)) : S.free;

    const seenT = new Set();
    const headlines = [...(raw.blogs || []), ...(raw.techmeme || []), ...(raw.guardian || []), ...(raw.gnews || []), ...(raw.youtube || [])]
      .filter(h => now - Date.parse(h.at) < 7 * DAY)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .filter(h => { const k = h.t.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60); if (seenT.has(k)) return false; seenT.add(k); return true; })
      .slice(0, 16);

    const newToday = [
      ...(raw.arxiv || []).slice(0, 4).map(a => ({ at: a.at, t: `New on arXiv: ${a.t}`, url: a.url })),
      ...(raw.blogs || []).map(b => ({ at: b.at, t: `${b.src}: ${b.t}`, url: b.url })),
      ...disc.filter(d => d.up > 300).map(d => ({ at: d.at, t: `${d.src}: ${d.t}`, url: d.url })),
      ...ghRows.filter(g => g.age <= 1).map(g => ({ at: g.created, t: `${g.repo} is new on GitHub`, url: `https://github.com/${g.repo}` })),
      ...ghRows.flatMap(g => { const p = prev("gh:" + g.repo); return [1e3, 5e3, 1e4, 5e4].filter(m => p && p.v < m && g.stars >= m).map(m => ({ at: fetchedAt, t: `${g.repo} passes ${fmt(m)} GitHub stars`, url: `https://github.com/${g.repo}` })); })
    ].filter(n => now - Date.parse(n.at) < DAY).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 12);

    const top = rising[0];
    const lead = Object.entries(rising.reduce((a, r) => (a[r.cat] = (a[r.cat] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1])[0];
    const newModels = models.filter(m => (now - Date.parse(m.at)) / DAY <= 7);
    const pulse = {
      trending: raw.github || raw.hfModels ? items.length : S.pulse.trending,
      accelerating: raw.github || raw.hfModels ? items.filter(i => (i.grow ?? 0) >= 100).length : S.pulse.accelerating,
      newModels: raw.hfModels ? newModels.length : S.pulse.newModels,
      discussions: disc.length ? disc.filter(d => now - Date.parse(d.at) < DAY).length : S.pulse.discussions,
      stars: raw.github ? ghRows.reduce((a, g) => a + g.d24, 0) : S.pulse.stars
    };
    const brief = [
      top && `Top mover: ${top.name}, score ${top.score}${top.grow > 0 ? `, up ${top.grow}% in a day` : ""}.`,
      lead && lead[1] > 1 && `${lead[1]} of the top ${rising.length} are in ${lead[0]}.`,
      raw.hfModels && `Hugging Face has ${newModels.length} trending models released this week, ${newModels.filter(m => m.lic === "Open source").length} of them open source.`,
      `You can call ${freeCounts.zen + freeCounts.or} models for free: ${freeCounts.zen} on OpenCode Zen and ${freeCounts.or} on OpenRouter.`
    ].filter(Boolean);

    const github = ghRows.length ? [...ghRows].sort((a, b) => b.d24 - a.d24).slice(0, 20).map(g => ({ repo: g.repo, stars: g.stars, d24: g.d24, est: g.est, forks: g.forks, contrib: (raw.contrib || {})[g.repo] ?? null, score: g.score, cat: g.cat, desc: g.desc })) : S.github;

    return {
      updated: fetchedAt, generated: fetchedAt, live, total: counted.length, isSnapshot: false,
      pulse, brief: brief.length ? brief : S.brief, freeCounts, rising, activity,
      models: models.length ? models.slice(0, 6) : S.models, github, discussions, newToday: newToday.length ? newToday : S.newToday,
      free: freeRows.map(f => ({ ...f, coding: f.coding || null, limit: freeLimit(f.prov)?.short || null, added: spotted?.free?.events?.some(e => e.type === "added" && e.name === f.name && e.prov === f.prov && now - Date.parse(e.at) < DAY) || false })),
      freeChanges: spotted?.free ? { since: spotted.free.since, events: spotted.free.events.filter(e => now - Date.parse(e.at) < DAY).reverse() } : null,
      headlines, breakouts, hype: hypeCheck(raw, ghRows, models, now), receipts: receipts(spotted, now), trackingSince: spotted?.since || null
    };
  }

  // Fetch one source by name, e.g. fetchOne("reddit"). Returns null if it fails or is empty.
  async function fetchOne(name, opts = {}) {
    try { const v = await makeSources(opts)[name](); return v?.length ? v : null; } catch { return null; }
  }

  // "Today in AI": the 30-second version, used at the top of the homepage and the morning email. Up to five
  // sentences, each built from one real number in the built data (no AI writing it). Returns [{ k, html-free text, url }].

  /* ---------- follow: topics and labs (Your feed, per-topic RSS, new-tab page) ---------- */
  const FOLLOW_TOPICS = [["agents", "Agents", r => r.cat === "Agents"], ["coding", "Coding", r => r.cat === "Coding"], ["vision", "Vision", r => r.cat === "Vision"],
    ["research", "Research", r => r.cat === "Research" || r.kind === "paper"], ["tools", "Tools", r => r.cat === "Tools" || r.cat === "Infrastructure"],
    ["open", "Open models", r => r.kind === "model"], ["free", "Free models", r => r.kind === "free"], ["repos", "GitHub repos", r => r.kind === "repo"],
    ["ondevice", "On-device", r => r.kind !== "news" && ON_DEVICE.test(`${r.text} ${r.desc || ""} ${r.meta || ""}`)]];
  // On-device: models and tools that run on your own laptop, phone or edge box. Small models (up to 8B) count too.
  const ON_DEVICE = /on[- ]device|offline|local[- ]?(llm|ai|first|model)|runs? (locally|on your)|gguf|\bmlx\b|llama\.cpp|whisper\.cpp|ollama|lm ?studio|onnx|webgpu|edge (ai|device)|mobile|iphone|android|raspberry|jetson|(^|[^0-9a-z.])(0?\.\d+|[1-8](\.\d+)?) ?b\b/i;
  const FOLLOW_LABS = [["anthropic", "Anthropic", "anthropic|claude"], ["openai", "OpenAI", "openai|gpt-?\\d|chatgpt|sora|codex"], ["google", "Google", "google|gemini|gemma|deepmind"],
    ["meta", "Meta", "meta|llama|facebook"], ["qwen", "Qwen", "qwen|alibaba"], ["deepseek", "DeepSeek", "deepseek"], ["mistral", "Mistral", "mistral|magistral|devstral|codestral"],
    ["microsoft", "Microsoft", "microsoft|phi-\\d"], ["nvidia", "NVIDIA", "nvidia|nemotron"], ["xai", "xAI", "xai|grok"], ["moonshot", "Moonshot", "moonshot|kimi"],
    ["minimax", "MiniMax", "minimax"], ["amazon", "Amazon", "amazon"], ["apple", "Apple", "apple"]].map(([k, n, re]) => [k, n, new RegExp("(^|[^a-z])(" + re + ")", "i")]);
  // Every repo, model, paper, free model and headline in a day's data, in one shape.
  function feedItems(D) {
    const items = [], linkFor = r => r.url || (r.src === "gh" ? `https://github.com/${r.owner}/${r.name}` : r.src === "hf" ? `https://huggingface.co/${r.owner}/${r.name}` : "#");
    (D.rising || []).forEach(r => items.push({ kind: r.src === "gh" ? "repo" : r.src === "hf" ? "model" : r.src === "paper" ? "paper" : "launch", cat: r.cat, title: r.name, who: r.owner, text: `${r.owner} ${r.name} ${r.desc || ""}`, desc: r.desc || "", url: linkFor(r), score: r.score, at: r.at, hist: (r.src === "gh" || r.src === "hf") ? r.src + ":" + r.owner + "/" + r.name : null, meta: (r.meta || []).slice(0, 2).join(" · "), w: 3 }));
    (D.models || []).forEach(m => items.push({ kind: "model", cat: m.cat, title: m.name, who: m.org, text: `${m.org} ${m.name}`, desc: "", url: `https://huggingface.co/${m.org}/${m.name}`, score: m.score, at: m.at, hist: "hf:" + m.org + "/" + m.name, meta: `${fmt(m.dl)} downloads${m.size ? " · " + m.size : ""}`, w: 2 }));
    (D.github || []).forEach(g => items.push({ kind: "repo", cat: g.cat, title: g.repo.split("/")[1], who: g.repo.split("/")[0], text: `${g.repo} ${g.desc || ""}`, desc: g.desc || "", url: "https://github.com/" + g.repo, score: g.score, hist: "gh:" + g.repo, meta: `★ ${fmt(g.stars)}${g.d24 != null ? " · +" + fmt(g.d24) + " in 24h" : ""}`, w: 2 }));
    (D.free || []).forEach(f => items.push({ kind: "free", cat: "", title: f.name, who: f.prov, text: `${f.name} ${f.url || ""}`, desc: "", url: f.url || "#free", score: f.added ? 80 : 40, meta: `Free on ${f.prov}${f.added ? " · new today" : ""}`, w: 1 }));
    (D.headlines || []).forEach(h => items.push({ kind: "news", cat: "", title: h.t, who: h.src, text: `${h.src} ${h.t}`, desc: "", url: h.url, score: 60, at: h.at, meta: `${h.src} · ${ago(h.at)}`, w: 1 }));
    return items;
  }
  // Items matching any of the followed keys, each with the reasons ("why"), best first.
  function matchFollow(items, keys) {
    const topics = FOLLOW_TOPICS.filter(t => keys.includes(t[0])), labs = FOLLOW_LABS.filter(l => keys.includes(l[0]));
    const seen = new Set(), hits = [];
    for (const it of items) {
      const id = it.kind + "|" + (it.url === "#free" ? it.title + it.who : it.url);
      if (seen.has(id)) continue;
      const why = [...topics.filter(t => t[2](it)).map(t => t[1]), ...labs.filter(l => l[2].test(it.text)).map(l => l[1])];
      if (!why.length) continue;
      seen.add(id); hits.push({ ...it, why });
    }
    return hits.sort((a, b) => b.w - a.w || b.score - a.score);
  }

  function todayInAI(D, now = Date.now()) {
    const out = [], day = iso => iso && now - Date.parse(iso) < DAY;
    const clip = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s;
    const gh = [...(D.github || [])].filter(g => g.d24 > 0).sort((a, b) => b.d24 - a.d24)[0];
    if (gh) out.push({ k: "Repos", text: `${gh.repo} gained ${gh.est ? "about " : ""}${comma(gh.d24)} stars in a day, more than any other AI repo on Upcurrent (${comma(gh.stars)} total).`, url: "https://github.com/" + gh.repo, id: "gh:" + gh.repo });
    const newM = (D.models || []).filter(m => now - Date.parse(m.at) <= 7 * DAY).sort((a, b) => b.score - a.score);
    if (newM[0]) { const m = newM[0]; out.push({ k: "Models", text: `${m.org}/${m.name} leads the ${Math.max(newM.length, D.pulse?.newModels || 0)} new model${Math.max(newM.length, D.pulse?.newModels || 0) === 1 ? "" : "s"} trending on Hugging Face this week${m.size ? ` (${m.size} parameters)` : ""}.`, url: `https://huggingface.co/${m.org}/${m.name}`, id: `hf:${m.org}/${m.name}` }); }
    const lab = (D.headlines || []).filter(h => h.kind === "Lab blog" && day(h.at)).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    if (lab[0]) out.push({ k: "Labs", text: `${lab[0].src}: ${clip(lab[0].t, 110)}${lab.length > 1 ? ` (${lab.length} lab posts in the last 24 hours)` : ""}.`.replace(/([.!?])\.$/, "$1"), url: lab[0].url });
    const free = D.free || [], added = free.filter(f => f.added);
    if (free.length) out.push({ k: "Free", text: `${free.length} AI models are free to use today${added.length ? `; newly free: ${added.slice(0, 2).map(f => f.name).join(" and ")}${added.length > 2 ? ` and ${added.length - 2} more` : ""}` : ""}.`, url: null, anchor: "#free" });
    const talk = (D.discussions || []).filter(d => day(d.at) && d.com >= 20).sort((a, b) => b.com - a.com)[0];
    if (talk) out.push({ k: "Talk", text: `Most discussed: "${clip(talk.t, 90)}", ${comma(talk.com)} comments on ${talk.src}.`, url: talk.url });
    return out;
  }

  root.UpcurrentCore = { fetchAll, fetchOne, parseFeed, build, updateHistory, updateSpotted, ghMoves, moveHistory, FREE_LIMITS, freeLimit, codingWhy, findBreakouts, receipts, todayInAI, FOLLOW_TOPICS, FOLLOW_LABS, feedItems, matchFollow, MILESTONES, SOURCE_NAMES, fmt, comma, ago };
  if (typeof module !== "undefined" && module.exports) module.exports = root.UpcurrentCore;
})(typeof globalThis !== "undefined" ? globalThis : this);
