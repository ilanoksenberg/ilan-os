// Renders the social-share images (1200x630) into site/assets/og/: one for the home page and one per
// product, in English and Hebrew. Needs Playwright (dev only): `node site/og.mjs`, then `node site/build.mjs`.
import { readFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { site, t, projects } from './content.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'assets', 'og');
mkdirSync(OUT, { recursive: true });

const glow = { bodek: '#2f5bff', yai: '#5b5bf0', pod: '#e0468a', pico: '#9fcc1f', tsomet: '#8fc21f', nibit: '#e07a4a' };
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const dataUri = (f) => `data:image/${f.endsWith('.png') ? 'png' : f.endsWith('.jpg') ? 'jpeg' : 'webp'};base64,${readFileSync(f).toString('base64')}`;
const firstShot = (id) => {
  const d = join(ROOT, 'shots', id);
  if (!existsSync(d)) return null;
  const f = readdirSync(d).filter((x) => /\.(png|jpe?g|webp)$/i.test(x)).sort()[0];
  return f ? join(d, f) : null;
};

const page = (lang, inner, accent = '#8b8bff') => `<!doctype html><html lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700&family=Heebo:wght@500;600;700&family=JetBrains+Mono:wght@500&display=swap">
<style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;background:#09090b;color:#f4f4f5;font-family:Inter,Heebo,sans-serif;position:relative}
body:before{content:"";position:absolute;inset:0;background:radial-gradient(80% 90% at ${lang === 'he' ? '15%' : '85%'} 0%, ${accent}55 0, transparent 60%)}
.wrap{position:absolute;inset:0;padding:72px 84px;display:flex;flex-direction:column;justify-content:space-between}
.brand{display:flex;align-items:center;gap:16px;font-weight:600;font-size:28px}
.badge{width:52px;height:52px;border-radius:12px;background:#8b8bff;color:#0b0b14;display:grid;place-items:center;font-size:20px;font-weight:700}
h1{font-size:64px;line-height:1.08;letter-spacing:-.02em;font-weight:700}
h1 span{color:#8b8bff}
.sub{font-family:'JetBrains Mono',monospace;font-size:20px;letter-spacing:.08em;color:#a1a1aa;text-transform:uppercase}
.p-text{max-width:520px}
.p-name{font-size:72px;font-weight:700;letter-spacing:-.02em;line-height:1}
.p-tag{margin-top:24px;font-size:30px;line-height:1.35;color:#d4d4d8}
.kind{display:inline-block;margin-bottom:22px;padding:6px 14px;border-radius:999px;background:#1e1b4b;color:#c7c7ff;font-size:20px;font-weight:600}
.shot{position:absolute;${lang === 'he' ? 'left' : 'right'}:70px;top:70px;bottom:-60px;display:flex;align-items:flex-start}
.shot img{display:block;border-radius:28px;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 10px #16161c,0 0 0 11px #2a2a33}
.shot.phone img{height:620px}
.shot.desk{top:110px}.shot.desk img{width:480px;border-radius:12px}
</style></head><body>${inner}</body></html>`;

const brand = (lang) => `<div class="brand"><div class="badge">IO</div>${esc(site.name[lang])}</div>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  const shoot = async (html, name) => {
    await p.setContent(html, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: join(OUT, name) });
    console.log('og', name);
  };
  for (const lang of ['en', 'he']) {
    const L = t[lang];
    await shoot(page(lang, `<div class="wrap">${brand(lang)}<h1>${esc(L.h1a)} <span>${esc(L.h1b)}</span></h1><div class="sub">${esc(L.eyebrow)}</div></div>`), `home-${lang}.png`);
    for (const pr of projects) {
      const c = pr[lang];
      const f = firstShot(pr.id);
      let shot = '';
      if (f) {
        const sz = await p.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, dataUri(f));
        shot = `<div class="shot ${sz[1] > sz[0] ? 'phone' : 'desk'}"><img src="${dataUri(f)}" alt=""></div>`;
      }
      const textW = f ? '' : ' style="max-width:none"';
      await shoot(page(lang, `<div class="wrap">${brand(lang)}<div class="p-text"${textW}><span class="kind">${esc(L.kinds[pr.kind])}</span><div class="p-name">${esc(c.name)}</div><div class="p-tag">${esc(c.tagline)}</div></div><div></div></div>${shot}`, glow[pr.id]), `${pr.id}-${lang}.png`);
    }
  }
  await b.close();
})();
