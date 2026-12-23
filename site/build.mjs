// Static site generator: node site/build.mjs  →  site/dist/
// No dependencies. English at /, Hebrew at /he/, one page per project.
import { cpSync, mkdirSync, writeFileSync, copyFileSync, rmSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, t, projects } from './content.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
// Cache-busting: asset URLs carry a hash of their content, so a new deploy is fetched at once.
import { createHash } from 'node:crypto';
const ver = (f) => createHash('sha1').update(readFileSync(join(ROOT, 'assets', f))).digest('hex').slice(0, 8);
const V = { css: ver('style.css'), js: ver('app.js') };
const DIST = join(ROOT, 'dist');
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

rmSync(DIST, { recursive: true, force: true });
const write = (rel, html) => { const f = join(DIST, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); };

// --- icons (inline stroke SVG, decorative) ---
const icon = {
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/></svg>',
  github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-1-2.5c3 0 6-1.5 6-6.5a5 5 0 0 0-1.5-3.5 4.5 4.5 0 0 0 0-3.5s-1.2-.3-3.5 1.3a12 12 0 0 0-6 0C6.7 1.2 5.5 1.5 5.5 1.5a4.5 4.5 0 0 0 0 3.5A5 5 0 0 0 4 8.5c0 5 3 6.5 6 6.5a3 3 0 0 0-1 2.5V21"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ic-arrow"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

// --- paths ---
const homePath = (lang) => (lang === 'en' ? '' : 'he/');
const projPath = (lang, id) => `${homePath(lang)}projects/${id}/`;
const up = (rel) => '../'.repeat(rel.split('/').filter(Boolean).length); // rel is a directory path

// --- screenshots: drop images into site/shots/<project-id>/ (sorted by file name) ---
const SHOTS = join(ROOT, 'shots');
function imgSize(file) {
  const b = readFileSync(file);
  if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const k = b.toString('ascii', 12, 16);
    if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (k === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  for (let i = 2; i < b.length - 9;) { // JPEG: walk segments to a SOF marker
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return [1440, 900];
}
const shotsOf = (id) => {
  const dir = join(SHOTS, id);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort().map((f) => {
    const [w, h] = imgSize(join(dir, f));
    return { src: `shots/${id}/${f}`, w, h, phone: w < h, name: f.replace(/^\d+[-_]?/, '').replace(/\.\w+$/, '').replace(/[-_]+/g, ' ') };
  });
};
const shotCap = (L, p, s) => (p.shotCaptions && p.shotCaptions[s.src.split('/').pop()]?.[L.lang]) || s.name;
const shotAlt = (L, p, s) => `${p[L.lang].name}: ${shotCap(L, p, s)}`;
const shotImg = (L, p, s, base, lazy = true) => `<img src="${base}${s.src}" width="${s.w}" height="${s.h}" alt="${esc(shotAlt(L, p, s))}"${lazy ? ' loading="lazy"' : ''} decoding="async">`;

// Showcase: a device "stage" (laptop + phone, or a fan of phones) and an "inside the app" story.
const laptop = (L, p, s, base, lazy) => `<div class="dev-laptop"><div class="dev-bar" aria-hidden="true"><i></i><i></i><i></i></div>${shotImg(L, p, s, base, lazy)}</div>`;
const phone = (L, p, s, base, lazy, cls = '') => `<div class="dev-phone${cls}">${shotImg(L, p, s, base, lazy)}</div>`;
function stage(L, p, base, { mini = false, href = '' } = {}) {
  const sh = shotsOf(p.id);
  if (!sh.length) return '';
  const desk = sh.filter((x) => !x.phone), phones = sh.filter((x) => x.phone);
  const tag = href ? 'a' : 'div';
  const attrs = `class="stage stage-${p.id}${mini ? ' is-mini' : ''}${desk.length ? ' has-laptop' : ' is-fan'}"${href ? ` href="${href}"` : ''} aria-hidden="${href ? 'false' : 'true'}"${href ? ` aria-label="${esc(p[L.lang].name)}"` : ''}`;
  if (desk.length) return `<${tag} ${attrs}>${laptop(L, p, desk[0], base, mini)}${phones[0] ? phone(L, p, phones[0], base, mini) : ''}</${tag}>`;
  const n = mini ? 3 : Math.min(5, phones.length);
  const order = phones.slice(0, n);
  return `<${tag} ${attrs}>${order.map((x, i) => phone(L, p, x, base, mini, ` f${n}-${i}`)).join('')}</${tag}>`;
}
function story(L, p, base) {
  const sh = shotsOf(p.id);
  if (sh.length < 2) return '';
  const he = L.lang === 'he';
  return `<section class="section-sm story" id="shots" aria-label="${he ? 'בתוך המוצר' : 'Inside the product'}">
    <h2 class="eyebrow">${he ? 'בתוך המוצר' : 'Inside the product'}</h2>
    <div class="story-in">
      <ol class="story-list" role="tablist">${sh.map((x, i) => `<li><button type="button" role="tab" id="st-${i}" aria-controls="sv-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span class="story-n mono">${String(i + 1).padStart(2, '0')}</span><span>${esc(shotCap(L, p, x))}</span></button></li>`).join('')}</ol>
      <div class="story-view">${sh.map((x, i) => `<figure class="story-shot${x.phone ? ' is-phone' : ''}" role="tabpanel" id="sv-${i}" aria-labelledby="st-${i}"${i ? ' hidden' : ''}>${x.phone ? phone(L, p, x, base, i > 0) : `<div class="story-frame">${shotImg(L, p, x, base, i > 0)}</div>`}</figure>`).join('')}</div>
    </div>
  </section>`;
}

const linkLabel = (L, key) => ({ visitSite: L.visitSite, openApp: L.openApp }[key] || key);

const personLd = () => ({
  '@type': 'Person', '@id': `${site.baseUrl}#person`, name: site.name.en, alternateName: site.name.he,
  jobTitle: 'Software engineer and founder', url: site.baseUrl, image: `${site.baseUrl}assets/og/home-en.png`,
  sameAs: [site.linkedin], knowsAbout: ['Full-stack development', 'Angular', 'React Native', 'NestJS', 'Google Cloud', 'Product management', 'AI products'],
});
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })) });
const ogLocale = (lang) => (lang === 'he' ? 'he_IL' : 'en_US');
const clip = (s, n = 158) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[,:;.\s]+$/, '') + '…');
function head(L, { title, description, rel, alt, canonical, image, imageAlt, type = 'website', ld = [] }) {
  const base = up(rel);
  const enUrl = L.lang === 'en' ? canonical : alt;
  const img = `${site.baseUrl}${image || `assets/og/home-${L.lang}.png`}`;
  return `<!doctype html>
<html lang="${L.lang}" dir="${L.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(clip(description))}">
<meta name="author" content="${esc(site.name[L.lang])}">
<link rel="canonical" href="${site.baseUrl}${canonical}">
<link rel="alternate" hreflang="${L.lang}" href="${site.baseUrl}${canonical}">
<link rel="alternate" hreflang="${L.other}" href="${site.baseUrl}${alt}">
<link rel="alternate" hreflang="x-default" href="${site.baseUrl}${enUrl}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${esc(site.name[L.lang])}">
<meta property="og:locale" content="${ogLocale(L.lang)}">
<meta property="og:locale:alternate" content="${ogLocale(L.other)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(clip(description))}">
<meta property="og:url" content="${site.baseUrl}${canonical}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(imageAlt || title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(clip(description))}">
<meta name="twitter:image" content="${img}">
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n')}
<meta name="theme-color" content="#09090B">
<link rel="icon" href="${base}assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Heebo:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="${base}assets/style.css?v=${V.css}">
<script defer src="${base}assets/app.js?v=${V.js}"></script>
</head>`;
}

function nav(L, rel, altHref, onHome) {
  const base = up(rel);
  const home = base + homePath(L.lang);
  const a = (hash) => (onHome ? `#${hash}` : `${home}#${hash}`);
  return `<a class="skip" href="#main">${L.lang === 'he' ? 'דלג לתוכן' : 'Skip to content'}</a>
<header class="nav">
  <div class="wrap nav-in">
    <a class="brand" href="${home}"><span class="logo" aria-hidden="true">IO</span><span>${esc(site.name[L.lang])}</span></a>
    <nav class="nav-links" id="nav-links" aria-label="${L.lang === 'he' ? 'ראשי' : 'Main'}">
      <a href="${a('products')}">${L.nav.products}</a>
      <a href="${a('how')}">${L.nav.how}</a>
      <a href="${a('experience')}">${L.nav.experience}</a>
      <a href="${a('contact')}">${L.nav.contact}</a>
      <a class="lang" href="${altHref}" hreflang="${L.other}" lang="${L.other}">${L.otherLabel}</a>
      <a class="btn btn-light btn-sm" href="${a('contact')}">${L.nav.cta}</a>
    </nav>
    <button class="menu-btn" type="button" aria-label="${L.nav.menu}" aria-expanded="false" aria-controls="nav-links">${icon.menu}</button>
  </div>
</header>`;
}

function footer(L) {
  return `<footer class="footer"><div class="wrap footer-in">
  <span>© ${new Date().getFullYear()} ${esc(site.name[L.lang])} · ${L.footer}</span>
  <span class="footer-links"><a href="${site.baseUrl}${cvPath(L.lang)}">${L.lang === 'he' ? 'קורות חיים' : 'CV'}</a><a href="${site.linkedin}" rel="noopener" target="_blank">LinkedIn</a><a href="${waLink(L)}" rel="noopener" target="_blank">WhatsApp</a></span>
</div></footer>`;
}

const waText = (L, about) => L.lang === 'he'
  ? `היי אילן, הגעתי מהפורטפוליו שלך${about ? ` (${about})` : ''} ואשמח לדבר.`
  : `Hi Ilan, I found you through your portfolio${about ? ` (${about})` : ''} and would love to talk.`;
const waLink = (L, about) => esc(`${site.whatsapp}?text=${encodeURIComponent(waText(L, about))}`);
// Hebrew lists of mostly-English items: isolate each item and separate with a middle dot, so commas don't jump sides.
const skillList = (L, d) => L.lang !== 'he' ? d : d.split(/,\s*(?![^()]*\))/).map((x) => x.trim()).map((x) => `<bdi${x.length < 26 ? ' class="nw"' : ''}>${x}</bdi>`).join(' · ');
const urlOf = (L, p) => (L.lang === 'he' && p.urlHe) || p.url;
const stackOf = (L, p) => (L.lang === 'he' && p.stackHe) || p.stack;
const kindBadge = (L, kind) => `<span class="badge badge-${kind.toLowerCase()}">${L.kinds[kind]}</span>`;
const factLabel = (L, k) => L.labels[k] || k;

function card(L, p, rel) {
  const c = p[L.lang];
  const page = up(rel) + projPath(L.lang, p.id);
  const links = p.links.map(([k, href]) => `<a class="btn btn-ghost" href="${href}" target="_blank" rel="noopener">${linkLabel(L, k)} ${icon.ext}</a>`).join('');
  const shotLabel = p.kind === 'Stealth' ? L.stealthNote : `${c.name}`;
  return `<article class="card${p.more ? ' is-more' : ''}${p.kind === 'Stealth' ? ' is-stealth' : ''}" data-id="${p.id}">
  <button class="card-head" type="button" aria-expanded="false" aria-controls="d-${p.id}">
    <span class="card-top"><span class="card-name">${esc(c.name)}</span>${kindBadge(L, p.kind)}</span>
    <span class="card-url mono" dir="auto">${esc(urlOf(L, p))}</span>
    <span class="card-desc">${esc(c.card)}</span>
    <span class="card-stack" dir="ltr">${esc(stackOf(L, p))}</span>
    <span class="card-cta"><span class="when-closed">${L.open} ↓</span><span class="when-open">${L.close} ↑</span></span>
  </button>
  <div class="card-body" id="d-${p.id}" hidden>
    <div class="card-cols">
      <div><h3 class="eyebrow">${L.labels.problem}</h3><p>${esc(c.problem)}</p></div>
      <div class="span2"><h3 class="eyebrow">${L.labels.does}</h3><ul class="arrows">${c.feats.map(([ft]) => `<li>${esc(ft)}</li>`).join('')}</ul></div>
    </div>
    ${stage(L, p, up(rel), { mini: true, href: `${page}#shots` })}
    <dl class="facts">${c.facts.map(([k, v]) => `<div><dt>${factLabel(L, k)}</dt><dd>${esc(v)}</dd></div>`).join('')}<div><dt>${L.labels.stack}</dt><dd dir="ltr">${esc(p.stack)}</dd></div></dl>
    <div class="btn-row"><a class="btn btn-light" href="${page}">${p.kind === 'Stealth' ? L.earlyAccess : L.productPage} ${icon.arrow}</a>${links}</div>
  </div>
</article>`;
}

function home(lang) {
  const L = t[lang];
  const rel = homePath(lang);
  const alt = homePath(L.other);
  const altHref = up(rel) + alt;
  const hasMore = projects.some((p) => p.more);
  const f = L.form;
  const html = `${head(L, { title: L.title, description: L.description, rel, alt, canonical: rel, ld: [{ '@context': 'https://schema.org', '@graph': [personLd(), { '@type': 'WebSite', '@id': `${site.baseUrl}#website`, url: site.baseUrl, name: site.name.en, alternateName: site.name.he, inLanguage: ['en', 'he'], publisher: { '@id': `${site.baseUrl}#person` } }, { '@type': 'ProfilePage', url: `${site.baseUrl}${rel}`, inLanguage: L.lang, mainEntity: { '@id': `${site.baseUrl}#person` } }] }] })}
<body>
${nav(L, rel, altHref, true)}
<main id="main">
<section class="hero wrap">
  <p class="pill"><span class="dot" aria-hidden="true"></span>${L.available}</p>
  <p class="eyebrow-box mono">${L.eyebrow}</p>
  <div class="hero-grid">
    <h1>${L.h1a} <span class="accent">${L.h1b}</span></h1>
    <div class="hero-side">
      <p class="lead">${L.lead}</p>
      <div class="btn-row"><a class="btn btn-light" href="#contact">${L.ctaPrimary}</a><a class="btn btn-wa" href="${waLink(L)}" target="_blank" rel="noopener">${icon.whatsapp}${L.ctaWhatsapp}</a><a class="btn btn-ghost" href="${cvPath(lang).replace(rel, '')}">${lang === 'he' ? 'קורות חיים' : 'CV'}</a></div>
    </div>
  </div>
</section>

<section class="wrap section" id="how" aria-labelledby="loop-t">
  <h2 class="eyebrow" id="loop-t">${L.loopTitle}</h2>
  <ol class="loop">${L.loop.map(([s, d], i) => `<li${i === 5 ? ' class="hot"' : ''}><strong>${s}</strong><span>${d}</span></li>`).join('')}</ol>
  <p class="ai-note"><strong>${L.aiTitle}</strong><span>${L.aiNote}</span></p>
</section>

<section class="wrap section" id="products" aria-labelledby="prod-t">
  <div class="section-head"><h2 class="eyebrow" id="prod-t">${L.productsTitle}</h2><span class="eyebrow muted">${L.productsHint}</span></div>
  <div class="cards" data-more="closed">
    ${projects.map((p) => card(L, p, rel)).join('\n')}
  </div>
  ${hasMore ? `<div class="center"><button class="btn btn-ghost" type="button" id="more-btn" data-more="${L.more} ↓" data-fewer="${L.fewer} ↑" aria-expanded="false">${L.more} ↓</button></div>` : ''}
</section>

<section class="wrap section" aria-labelledby="offer-t">
  <h2 class="h2" id="offer-t">${L.offerTitle}</h2>
  <div class="grid3">${L.offer.map(([h, d]) => `<div class="panel"><h3>${h}</h3><p>${d}</p></div>`).join('')}</div>
</section>

<section class="wrap section" aria-labelledby="stack-t">
  <h2 class="h2" id="stack-t">${L.stackTitle}</h2>
  <div class="stack-grid">${L.stack.map(([h, d]) => `<div class="stack-item"><h3 class="eyebrow">${h}</h3><p dir="${L.dir}">${skillList(L, d)}</p></div>`).join('')}</div>
</section>


<section class="wrap section" id="experience" aria-labelledby="exp-t">
  <h2 class="h2" id="exp-t">${L.expTitle}</h2>
  <ol class="timeline">${L.exp.map(([when, role, org, d]) => `<li><span class="when mono">${when}</span><div><h3>${role}</h3>${org ? `<p class="org">${org}</p>` : ''}${d ? `<p>${d}</p>` : ''}</div></li>`).join('')}</ol>
</section>

<section class="wrap section" id="contact" aria-labelledby="contact-t">
  <div class="contact">
    <div class="contact-side">
      <p class="eyebrow">${L.nav.contact}</p>
      <h2 class="h2" id="contact-t">${L.contactTitle}</h2>
      <p class="sub">${L.contactLead}</p>
      <div class="contact-links">
        <a class="clink" href="tel:${site.phone}"><span class="cicon">${icon.phone}</span><span><small>${L.phone}</small><strong dir="ltr">${site.phoneDisplay}</strong></span></a>
        <a class="clink clink-wa" href="${waLink(L)}" target="_blank" rel="noopener"><span class="cicon">${icon.whatsapp}</span><span><small>${L.whatsapp}</small><strong>${L.whatsappCta}</strong></span></a>
        <a class="clink" href="${site.linkedin}" target="_blank" rel="noopener"><span class="cicon">${icon.linkedin}</span><span><small>${L.linkedin}</small><strong dir="ltr">linkedin.com/in/ilanoksenberg</strong></span></a>
      </div>
    </div>
    <form class="form" id="contact-form" data-email="${esc(site.email)}" data-endpoint="${esc(site.formEndpoint || '')}" data-mail-opened="${esc(f.mailOpened)}" data-wa="${site.whatsapp}" data-sent="${esc(f.sent)}" data-sending="${esc(f.sending)}" data-error="${esc(f.error)}" data-wa-send="${esc(f.waSend)}" data-required="${esc(f.required)}" novalidate>
      <input type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" class="hp">
      <div class="row2">
        <label>${f.name}<input name="name" type="text" autocomplete="name" placeholder="${f.namePh}" required></label>
        <label>${f.email}<input name="email" type="email" autocomplete="email" placeholder="${f.emailPh}" dir="ltr"></label>
      </div>
      <fieldset class="topics"><legend>${f.topic}</legend>
        ${f.topics.map((tp, i) => `<label class="chip"><input type="radio" name="topic" value="${tp}"${i === 0 ? ' checked' : ''}><span>${tp}</span></label>`).join('')}
      </fieldset>
      <label>${f.message}<textarea name="message" rows="5" placeholder="${f.messagePh}" required></textarea></label>
      <div class="form-foot"><span class="muted small" id="form-status" role="status">${f.note}</span><button class="btn btn-accent" type="submit">${f.send} ${icon.arrow}</button></div>
    </form>
  </div>
</section>

<section class="wrap section proof" aria-label="Roles">
  ${L.proof.map(([v, l]) => `<div><strong>${v}</strong><span>${l}</span></div>`).join('')}
</section>
</main>
${footer(L)}
</body>
</html>`;
  write(rel + 'index.html', html);
}

function projectPage(lang, p) {
  const L = t[lang];
  const c = p[lang];
  const rel = projPath(lang, p.id);
  const alt = projPath(L.other, p.id);
  const base = up(rel);
  const homeHref = base + homePath(lang);
  const stealth = p.kind === 'Stealth';
  const links = p.links.map(([k, href], i) => `<a class="btn ${i === 0 ? 'btn-light' : 'btn-ghost'}" href="${href}" target="_blank" rel="noopener">${linkLabel(L, k)} ${icon.ext}</a>`).join('');
  const talk = `<a class="btn ${p.links.length ? 'btn-ghost' : 'btn-light'}" href="${homeHref}#contact">${stealth ? L.earlyAccess : L.talk} ${icon.arrow}</a>`;
  const bizLabel = c.bizLabel ? L.labels[c.bizLabel] : L.labels.biz;
  const html = `${head(L, { title: `${c.name}: ${c.seo || c.tagline.split(/[:.,]/)[0]} | ${site.name[lang]}`, description: c.card || c.tagline, rel, alt, canonical: rel,
    image: `assets/og/${p.id}-${lang}.png`, imageAlt: `${c.name}: ${c.tagline}`, type: 'article',
    ld: [{ '@context': 'https://schema.org', '@type': p.kind === 'Employer' ? 'CreativeWork' : 'SoftwareApplication', name: c.name, description: c.card || c.tagline,
      ...(p.kind === 'Employer' ? {} : { applicationCategory: 'BusinessApplication', operatingSystem: 'Web' }),
      url: `${site.baseUrl}${rel}`, inLanguage: lang, image: `${site.baseUrl}assets/og/${p.id}-${lang}.png`,
      ...(p.links && p.links[0] ? { sameAs: p.links.map(([, h]) => h) } : {}),
      creator: { '@type': 'Person', name: site.name.en, url: site.baseUrl } },
      crumbs([[site.name[lang], `${site.baseUrl}${homePath(lang)}`], [L.allProducts, `${site.baseUrl}${homePath(lang)}#products`], [c.name, `${site.baseUrl}${rel}`]])] })}
<body>
${nav(L, rel, base + alt, false)}
<main id="main" class="wrap product">
  <a class="back" href="${homeHref}#products">${L.lang === 'he' ? '→' : '←'} ${L.allProducts}</a>
  <header class="p-hero">
    <div>
      <p class="p-meta">${kindBadge(L, p.kind)}<span class="mono accent-t" dir="auto">${esc(urlOf(L, p))}</span></p>
      <h1>${esc(c.name)}</h1>
      <p class="lead">${esc(c.tagline)}</p>
    </div>
    <div class="btn-row">${links}${talk}</div>
  </header>
  ${stealth ? `<div class="stealth-band"><span>${L.stealthNote}</span></div>` : ''}
  ${stage(L, p, base)}
  <section class="cols3">
    <div><h2 class="eyebrow">${L.labels.problem}</h2><p>${esc(c.problem)}</p></div>
    <div><h2 class="eyebrow">${stealth ? L.labels.building : L.labels.product}</h2><p>${esc(c.product)}</p></div>
    <div><h2 class="eyebrow">${L.labels.role}</h2><p>${esc(c.role)}</p></div>
  </section>
  <section class="section-sm">
    <h2 class="eyebrow">${L.labels.does}</h2>
    <div class="grid3">${c.feats.map(([h, d]) => `<div class="panel"><h3>${esc(h)}</h3><p>${esc(d)}</p></div>`).join('')}</div>
  </section>
  ${story(L, p, base)}
  ${c.arch.length ? `<section class="section-sm"><h2 class="eyebrow">${L.labels.built}</h2>
    <div class="arch">${c.arch.map(([h, d]) => `<div><span class="eyebrow">${esc(h)}</span><ul class="tags" dir="${L.dir}">${d.split(' · ').map((x) => `<li><bdi>${esc(x)}</bdi></li>`).join('')}</ul></div>`).join('')}</div></section>` : ''}
  ${c.biz ? `<section class="grid2 section-sm">
    <div class="panel"><h2 class="eyebrow">${bizLabel}</h2><p>${esc(c.biz)}</p></div>
    <div class="panel"><h2 class="eyebrow">${L.labels.eng}</h2><p>${esc(c.eng)}</p></div>
  </section>` : ''}
  <section class="p-cta panel">
    <h2>${L.contactTitle}</h2>
    <div class="btn-row"><a class="btn btn-light" href="${homeHref}#contact">${L.nav.cta} ${icon.arrow}</a><a class="btn btn-wa" href="${waLink(L, c.name)}" target="_blank" rel="noopener">${icon.whatsapp}${L.ctaWhatsapp}</a></div>
  </section>
</main>
${footer(L)}
</body>
</html>`;
  write(rel + 'index.html', html);
}


// --- CV: a one-page, printable résumé per language (cv/ and he/cv/), plus a PDF in assets/ ---
const cvPath = (lang) => `${homePath(lang)}cv/`;
const cvPdf = (lang) => `assets/ilan-oksenberg-cv-${lang}.pdf`;
function cvPage(lang) {
  const L = t[lang];
  const he = lang === 'he';
  const rel = cvPath(lang);
  const base = up(rel);
  const k = he
    ? { summary: 'תקציר', exp: 'ניסיון', products: 'מוצרים נבחרים', stack: 'טכנולוגיות', contact: 'יצירת קשר', print: 'הדפסה', pdf: 'הורדת PDF', back: 'לאתר', title: 'קורות חיים' }
    : { summary: 'Summary', exp: 'Experience', products: 'Selected products', stack: 'Skills', contact: 'Contact', print: 'Print', pdf: 'Download PDF', back: 'Back to site', title: 'CV' };
  const picks = projects.filter((p) => !p.more && p.kind !== 'Stealth' && p.kind !== 'Employer');
  const html = `${head(L, { title: `${k.title} | ${site.name[lang]}`, description: L.cvDescription, rel, alt: cvPath(L.other), canonical: rel, type: 'profile', ld: [{ '@context': 'https://schema.org', ...personLd() }] })}
<body class="cv-body">
<div class="cv-tools wrap"><a class="back" href="${base}${homePath(lang)}">${he ? '→' : '←'} ${k.back}</a><span class="btn-row"><a class="btn btn-ghost btn-sm" href="${base}${cvPath(L.other)}" hreflang="${L.other}">${L.otherLabel}</a><a class="btn btn-ghost btn-sm" href="${base}${cvPdf(lang)}" download>${k.pdf}</a><button class="btn btn-light btn-sm" type="button" onclick="window.print()">${k.print}</button></span></div>
<main id="main" class="cv">
  <header class="cv-head">
    <div><h1>${esc(site.name[lang])}</h1><p class="cv-role">${L.eyebrow}</p></div>
    <ul class="cv-contact">
      <li dir="ltr">${site.phoneDisplay}</li>
      <li dir="ltr"><a href="${site.linkedin}">linkedin.com/in/ilanoksenberg</a></li>
      <li dir="ltr"><a href="${site.baseUrl}${homePath(lang)}">${site.baseUrl.replace('https://', '')}${homePath(lang)}</a></li>
    </ul>
  </header>
  <section><h2>${k.summary}</h2><p>${L.cvSummary}</p></section>
  <section><h2>${k.exp}</h2>
    ${L.exp.map(([when, role, org, d]) => `<div class="cv-item"><div class="cv-row"><strong>${role}${org ? ` · ${org}` : ''}</strong><span class="cv-when">${when}</span></div>${d ? `<p>${d}</p>` : ''}</div>`).join('')}
  </section>
  <section><h2>${k.products}</h2>
    <div class="cv-grid">${picks.map((p) => `<div class="cv-item"><div class="cv-row"><strong>${esc(p[lang].name)}</strong><span class="cv-when">${L.kinds[p.kind]}</span></div><p>${esc(p[lang].card)}</p></div>`).join('')}</div>
  </section>
  <section><h2>${k.stack}</h2>
    <dl class="cv-skills">${L.stack.map(([h, d]) => `<div><dt>${h}</dt><dd dir="${L.dir}">${skillList(L, d)}</dd></div>`).join('')}</dl>
  </section>
</main>
</body>
</html>`;
  write(rel + 'index.html', html);
}

for (const lang of ['en', 'he']) {
  home(lang);
  cvPage(lang);
  for (const p of projects) projectPage(lang, p);
}

// assets
mkdirSync(join(DIST, 'assets'), { recursive: true });
cpSync(join(ROOT, 'assets'), join(DIST, 'assets'), { recursive: true });
if (existsSync(SHOTS)) for (const id of readdirSync(SHOTS)) {
  const d = join(SHOTS, id); mkdirSync(join(DIST, 'shots', id), { recursive: true });
  for (const f of readdirSync(d)) if (/\.(png|jpe?g|webp)$/i.test(f)) copyFileSync(join(d, f), join(DIST, 'shots', id, f));
}
write('.nojekyll', '');
write('CNAME', `${new URL(site.baseUrl).host}\n`); // custom domain (also set in the repo's Pages settings)
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}sitemap.xml\n`);
const today = new Date().toISOString().slice(0, 10);
const pairs = [[homePath('en'), homePath('he')], [cvPath('en'), cvPath('he')], ...projects.map((p) => [projPath('en', p.id), projPath('he', p.id)])];
const sm = pairs.flatMap(([en, he]) => [en, he].map((u) => `  <url><loc>${site.baseUrl}${u}</loc><lastmod>${today}</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${site.baseUrl}${en}"/>
    <xhtml:link rel="alternate" hreflang="he" href="${site.baseUrl}${he}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${site.baseUrl}${en}"/>
  </url>`));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sm.join('\n')}\n</urlset>\n`);
write('404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Not found | ${site.name.en}</title><link rel="stylesheet" href="${site.baseUrl}assets/style.css?v=${V.css}"></head><body><main class="wrap section"><h1>Page not found</h1><p><a class="btn btn-light" href="${site.baseUrl}">Home</a></p></main></body></html>`);
console.log(`Built ${sm.length} pages into ${DIST}`);
