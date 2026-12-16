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
@media(max-width:720px){.work{grid-template-columns:1fr}.services{grid-template-columns:1fr}.services svg{float:left;margin:0 14px 0 0}.services h2{min-height:28px;display:flex;align-items:center}.services p{clear:both}}
.work-intro{color:var(--muted)}
.work{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin-top:14px}
.work article{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius-lg);padding:18px;display:flex;flex-direction:column}
.work-tag{font:600 var(--text-sm,12px) var(--font-mono);color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px}
.work h3{font-size:var(--text-lg);margin:0 0 8px}
.work p{font-size:var(--text-md);color:var(--muted);margin:0 0 10px}
.work .for-you{margin:auto 0 0;padding-top:10px;border-top:1px solid var(--line);color:inherit}`;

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
<h2>Things I’ve built</h2>
<p class="work-intro">These are my own projects. Each one does a job by itself, and each shows a skill I can use for your business.</p>
<div class="work">
  <article>
    <div class="work-tag">Live website · Automation</div>
    <h3><a href="/">Upcurrent</a></h3>
    <p>This site. Every 30 minutes it collects data from more than 12 sources, including GitHub, Hugging Face and AI lab blogs, ranks what’s rising and publishes it. Nobody has to press a button.</p>
    <p class="for-you"><strong>For you:</strong> the same kind of automation can pull your orders, bookings or reviews into one place and keep it up to date.</p>
  </article>
  <article>
    <div class="work-tag">Live website · Tools</div>
    <h3><a href="https://satchel.upcurrent.dev/">Satchel</a></h3>
    <p>Over 1,000 free tools for everyday jobs, made for students and workers in the UK. They run in the browser, so files are never uploaded.</p>
    <p class="for-you"><strong>For you:</strong> fast pages that work well on phones and keep your customers’ details private.</p>
  </article>
  <article>
    <div class="work-tag">Web app · AI research</div>
    <h3><a href="https://rift-fawn.vercel.app/">Rift</a></h3>
    <p>Market research that starts from real complaints. It searches seven sources for problems people keep mentioning, groups them with AI and scores each idea from 0 to 100. Every idea links back to the posts behind it.</p>
    <p class="for-you"><strong>For you:</strong> I can read through your reviews and enquiries the same way and show you what customers ask for most.</p>
  </article>
  <article>
    <div class="work-tag">Mac app · AI agent</div>
    <h3><a href="https://github.com/anmolsrivastavadev-pixel/meatproxy">meatproxy</a></h3>
    <p>A command bar for controlling a Mac by voice or keyboard. It opens apps, sets timers and finds text on screen, or hands a longer task to an AI that clicks and types through it. It’s an early preview.</p>
    <p class="for-you"><strong>For you:</strong> AI that carries out real tasks on a computer, like copying details between systems, not just a chat box.</p>
  </article>
  <article>
    <div class="work-tag">Hackathon · Team lead</div>
    <h3><a href="https://github.com/anmolsrivastavadev-pixel/plzdiagram">plzdiagram</a></h3>
    <p>I lead a team of five in the Teens In AI hackathon. An AI describes a diagram, then our software checks it for mistakes, lays it out and draws it. I designed its catalogue of parts and sign off each milestone.</p>
    <p class="for-you"><strong>For you:</strong> anything the AI produces is checked before anyone sees it. I build your automations with the same care.</p>
  </article>
  <article>
    <div class="work-tag">AI research · Part-time role</div>
    <h3><a href="https://zenodo.org/records/24785215">Mindral research</a></h3>
    <p>Since November 2026 I’ve worked part-time as a research scientist at Mindral, an international AI research team. I co-authored <a href="https://zenodo.org/records/24785215">a published preprint</a> on how AI models decide when to use tools, and I now lead a workstream on how small models learn.</p>
    <p class="for-you"><strong>For you:</strong> I know where AI models go wrong, so the assistants I build for you are tested before you rely on them.</p>
  </article>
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
