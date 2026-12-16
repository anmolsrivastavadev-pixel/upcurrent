// Render with the same shell as About. Keep the project enquiry as the main call to action.
module.exports = function servicesPage({ page, SITE, breadcrumb }) {
  const url = SITE + "services/";
  const title = "Websites and AI automation for small businesses";
  const description = "I’m Anmol, the person behind Upcurrent. I build websites, booking forms and AI automations for small businesses. See what I’ve built, then start with a free mockup.";
  const email = "mailto:anmol@upcurrent.dev?subject=Project%20enquiry";
  const css = `
.service-contact{display:flex;align-items:center;flex-wrap:wrap;gap:10px 18px;margin-top:20px;color:var(--muted);font-size:var(--text-md)}
.service-contact a{background:var(--warm);color:var(--accent-ink);font-weight:700;padding:12px 20px;border-radius:var(--radius-md);text-decoration:none;text-align:center}
.service-contact a:hover{text-decoration:underline}
:focus-visible{outline:3px solid var(--link);outline-offset:4px}
.services{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.services section{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius-lg);padding:18px}
.services svg{display:block;width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;margin-bottom:16px}
.services h2{font-size:var(--text-lg);min-height:2.4em;margin-bottom:8px}
.services p{font-size:var(--text-md);color:var(--muted);margin:0}
.steps{margin:0;padding-left:1.5em}
.steps li{padding:4px 0 4px 6px}
.steps li::marker{font:600 var(--text-md) var(--font-mono);color:var(--up-text)}
.founding{margin:18px 0 0;border-left:3px solid var(--warm);padding:2px 0 2px 16px}
@media(max-width:720px){.work{grid-template-columns:1fr}.ba{gap:10px}.services{grid-template-columns:1fr}.services svg{float:left;margin:0 14px 0 0}.services h2{min-height:28px;display:flex;align-items:center}.services p{clear:both}}
.work-intro{color:var(--muted)}
.ba{display:grid;grid-template-columns:repeat(2,minmax(0,280px));gap:18px;margin-top:14px}
.ba figure{margin:0}
.ba img{display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:var(--radius-lg)}
.ba figcaption{font-size:var(--text-md);color:var(--muted);margin-top:8px}
.work-shot{display:block;margin:-18px -18px 14px}
.work-shot img{display:block;width:100%;height:auto;border-radius:var(--radius-lg) var(--radius-lg) 0 0;border-bottom:1px solid var(--line)}
.background{margin-top:18px;border-left:3px solid var(--line);padding:2px 0 2px 16px}
.background h3{font-size:var(--text-md);text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:0 0 6px}
.background p{margin:0 0 6px;color:var(--muted)}
.work{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin-top:14px}
.work article{overflow:hidden}
.work article{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius-lg);padding:18px;display:flex;flex-direction:column}
.work-tag{font:600 var(--text-sm,12px) var(--font-mono);color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px}
.work h3{font-size:var(--text-lg);margin:0 0 8px}
.work p{font-size:var(--text-md);color:var(--muted);margin:0 0 10px}
.work .for-you{margin:auto 0 0;padding-top:10px;border-top:1px solid var(--line);color:inherit}
@media(max-width:720px){.work{grid-template-columns:1fr}}`;

  const body = `<section>
<div class="eyebrow">Services</div>
<h1>${title}</h1>
<p class="lede">I’m Anmol, the person behind Upcurrent. I’m based in the UK and track what’s new in AI every day. I use it to build websites and automations that save small businesses time.</p>
<div class="service-contact"><a href="${email}">Email me about your project</a><span>I reply within one working day.</span></div>
</section>
<div class="services">
  <section>
    <svg aria-hidden="true" viewBox="0 0 24 24" style="color:var(--cool-text)"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 6.5h.1M9 6.5h.1M9 9v11"/></svg>
    <h2>Websites</h2>
    <p>Modern, accessible websites you can edit yourself. Your site will load quickly on phones, use HTTPS and let customers book or request a quote online.</p>
  </section>
  <section>
    <svg aria-hidden="true" viewBox="0 0 24 24" style="color:var(--up-text)"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M8 15l3 3 5-5"/></svg>
    <h2>Quotes, bookings &amp; lead follow-up</h2>
    <p>Customers get an instant reply when they request a quote or book online. You get reminders to follow up on each enquiry.</p>
  </section>
  <section>
    <svg aria-hidden="true" viewBox="0 0 24 24" style="color:var(--hot-text)"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM7 9h10M7 13h6"/></svg>
    <h2>AI assistants &amp; automation</h2>
    <p>Assistants use your own information to answer common customer questions. I can also automate data entry and copying between spreadsheets.</p>
  </section>
</div>
<section>
<h2>What a refresh looks like</h2>
<p class="work-intro">An example for a made-up local bakery, as seen on a phone.</p>
<div class="ba">
  <figure><img src="/img/work/bakery-before.webp" width="480" height="690" loading="lazy" alt="An old bakery website that is tiny and hard to read on a phone"><figcaption><strong>Before:</strong> tiny on a phone, and cake orders mean phoning the shop.</figcaption></figure>
  <figure><img src="/img/work/bakery-after.webp" width="480" height="690" loading="lazy" alt="A modern bakery website with an Order a cake button, opening hours and reviews"><figcaption><strong>After:</strong> customers order online, see if you’re open and read your reviews.</figcaption></figure>
</div>
</section>
<section>
<h2>Things I’ve built</h2>
<div class="work">
  <article>
    <a class="work-shot" href="/"><img src="/img/work/upcurrent.webp" width="960" height="600" loading="lazy" alt="Upcurrent dashboard showing what is rising in AI today"></a>
    <div class="work-tag">Live website · Automation</div>
    <h3><a href="/">Upcurrent</a></h3>
    <p>A website that updates itself every 30 minutes from more than 12 sources.</p>
    <p class="for-you"><strong>For you:</strong> automations that keep your orders, bookings or reviews up to date in one place.</p>
  </article>
  <article>
    <a class="work-shot" href="https://satchel.upcurrent.dev/"><img src="/img/work/satchel.webp" width="960" height="600" loading="lazy" alt="Satchel homepage: every tool for your PDFs"></a>
    <div class="work-tag">Live website · Tools</div>
    <h3><a href="https://satchel.upcurrent.dev/">Satchel</a></h3>
    <p>Over 1,500 free tools that run in the browser, so files are never uploaded.</p>
    <p class="for-you"><strong>For you:</strong> fast pages that work well on phones and keep customers’ details private.</p>
  </article>
  <article>
    <a class="work-shot" href="https://rift-fawn.vercel.app/"><img src="/img/work/rift.webp" width="960" height="600" loading="lazy" alt="Rift homepage: find business ideas hidden in real customer problems"></a>
    <div class="work-tag">Web app · AI</div>
    <h3><a href="https://rift-fawn.vercel.app/">Rift</a></h3>
    <p>Finds what customers keep complaining about online.</p>
    <p class="for-you"><strong>For you:</strong> I can go through your reviews and enquiries and show what customers ask for most.</p>
  </article>
  <article>
    <a class="work-shot" href="https://github.com/anmolsrivastavadev-pixel/meatproxy"><img src="/img/work/meatproxy.webp" width="960" height="600" loading="lazy" alt="meatproxy command bar listening to the phrase Open Calculator"></a>
    <div class="work-tag">Mac app · AI agent</div>
    <h3><a href="https://github.com/anmolsrivastavadev-pixel/meatproxy">meatproxy</a></h3>
    <p>Control a Mac by voice, or let AI click and type through a task.</p>
    <p class="for-you"><strong>For you:</strong> AI that does real jobs, like copying details between systems, not just chat.</p>
  </article>
</div>
<div class="background">
  <h3>Background</h3>
  <p><a href="https://github.com/anmolsrivastavadev-pixel/plzdiagram">plzdiagram</a>: I lead a team of five in the Teens In AI hackathon, building software that checks AI-made diagrams for mistakes.</p>
  <p><a href="https://zenodo.org/records/24785215">Mindral research</a>: part-time AI research scientist since November 2026, and co-author of a published preprint on how AI models decide when to use tools.</p>
</div>
</section>
<section>
<h2>How it works</h2>
<ol class="steps">
  <li>Tell me what’s slowing you down in a short email or call.</li>
  <li>I’ll make a <strong>free mockup</strong> so you can see how it works before you decide.</li>
  <li>If you like it, we’ll agree on a <strong>fixed price</strong> before I start building.</li>
</ol>
<p class="founding">I’m taking on my first 3 client projects at a reduced founding rate, in exchange for honest feedback and a testimonial.</p>
</section>
<section>
<h2>Have a project in mind?</h2>
<p>Email me at <a href="${email}">anmol@upcurrent.dev</a> with a few lines about your business and what you’d like to change.</p>
</section>`;

  return page({ title, description, canonical: url, body, css, signup: false, ogType: "website",
    ld: [breadcrumb([["Upcurrent", SITE], ["Services", url]])] });
};
