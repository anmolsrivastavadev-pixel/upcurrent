// Render with the same shell as About. Keep the project enquiry as the main call to action.
module.exports = function servicesPage({ page, SITE, breadcrumb }) {
  const url = SITE + "services/";
  const title = "Websites and AI automation for small businesses";
  const description = "I’m Anmol, the person behind Upcurrent. I build websites, booking forms and AI assistants for small businesses. Start with a free mockup.";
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
@media(max-width:720px){.services{grid-template-columns:1fr}.services svg{float:left;margin:0 14px 0 0}.services h2{min-height:28px;display:flex;align-items:center}.services p{clear:both}}`;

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
<h2>How it works</h2>
<ol class="steps">
  <li>Tell me what’s slowing you down in a short email or call.</li>
  <li>I’ll make a <strong>free mockup</strong> so you can see how it works before you decide.</li>
  <li>If you like it, we’ll agree on a <strong>fixed price</strong> before I start building.</li>
</ol>
<p class="founding">I’m taking on my first 3 client projects at a reduced founding rate, in exchange for honest feedback and a testimonial.</p>
</section>
<section>
<h2>Things I’ve built</h2>
<p>I built <a href="/">Upcurrent</a> to track what’s rising in AI. It collects data from GitHub, Hugging Face and other sources and updates automatically every 30 minutes. I also built an <a href="/llm-api-pricing/calculator/">LLM API cost calculator</a> to compare the cost of running different models.</p>
<!-- Add more projects here. -->
</section>
<section>
<h2>Have a project in mind?</h2>
<p>Email me at <a href="${email}">anmol@upcurrent.dev</a> with a few lines about your business and what you’d like to change.</p>
</section>`;

  return page({ title, description, canonical: url, body, css, signup: false, ogType: "website",
    ld: [breadcrumb([["Upcurrent", SITE], ["Services", url]])] });
};
