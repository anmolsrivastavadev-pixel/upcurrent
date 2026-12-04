// Builds the self-contained browser extension (extension/) and newtab-extension.zip from newtab/index.html.
// The page, its script, core.js and tokens.css are packaged inside the extension (no frame, no remote code);
// it only fetches Upcurrent's public JSON (CORS is open). Run after changing newtab/index.html:
//   node scripts/build-extension.cjs
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const EXT = path.join(ROOT, "extension");
const SITE = "https://upcurrent.dev/";
let html = fs.readFileSync(path.join(ROOT, "newtab", "index.html"), "utf8");

html = html
  .replace(/<meta name="robots"[^>]*>\n?/, "").replace(/<link rel="canonical"[^>]*>\n?/, "")
  .replace('href="../favicon.svg"', 'href="icon-128.png"').replace('href="../tokens.css"', 'href="tokens.css"')
  .replace('<script src="../core.js"></script>', '<script src="core.js"></script>')
  .replace(/<script data-goatcounter[^>]*><\/script>\n?/, "")
  .replace(/<p class="nt-foot">[\s\S]*?<\/p>/, `<p class="nt-foot">Live data from <a href="${SITE}">Upcurrent</a>, refreshed every 30 minutes. <a href="${SITE}feeds/">RSS feeds</a> · <a href="${SITE}alerts/">Model alerts by email</a></p>`)
  .replace(/target="_top"/g, "").replace(/ target=\\"_top\\"/g, "");
// Move the inline script to newtab.js (extension pages may not run inline scripts)
const m = html.match(/<script>\n([\s\S]*?)<\/script>/);
if (!m) throw new Error("inline script not found");
let js = m[1];
html = html.replace(m[0], '<script src="newtab.js"></script>');
html = html.replace(/\.\.\//g, SITE);
js = js.replace(/\.\.\//g, SITE).replace(/ target="_top"/g, "");
fs.writeFileSync(path.join(EXT, "newtab.html"), html);
fs.writeFileSync(path.join(EXT, "newtab.js"), js);
fs.copyFileSync(path.join(ROOT, "core.js"), path.join(EXT, "core.js"));
fs.copyFileSync(path.join(ROOT, "tokens.css"), path.join(EXT, "tokens.css"));
const zip = path.join(ROOT, "newtab-extension.zip");
fs.rmSync(zip, { force: true });
execSync(`zip -qr ${JSON.stringify(zip)} manifest.json newtab.html newtab.js core.js tokens.css icon-128.png`, { cwd: EXT });
console.log("Built extension/ and newtab-extension.zip");
