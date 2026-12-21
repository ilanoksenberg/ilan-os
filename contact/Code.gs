// Contact form backend for the portfolio site.
// Runs on your own Google account (Google Apps Script) and emails each message from your Gmail to you.
// Setup: script.google.com → New project → paste this file → Deploy → New deployment → Web app,
// Execute as: Me, Who has access: Anyone → Deploy, approve, copy the web app URL (…/exec)
// and put it in `formEndpoint` in site/content.mjs.

const TO = 'ilanoksenberg@gmail.com';
const MAX_PER_HOUR = 20; // simple flood guard across all visitors

function doPost(e) {
  try {
    const p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (p._honey) return reply({ ok: true }); // bots fill the hidden field
    const clip = (v, n) => String(v || '').trim().slice(0, n);
    const name = clip(p.name, 120);
    const message = clip(p.message, 5000);
    const email = clip(p.email, 200);
    const topic = clip(p.topic, 80);
    const page = clip(p.page, 300);
    if (!name || !message) return reply({ ok: false, error: 'missing' });

    const cache = CacheService.getScriptCache();
    const count = Number(cache.get('count') || 0);
    if (count >= MAX_PER_HOUR) return reply({ ok: false, error: 'busy' });
    cache.put('count', String(count + 1), 3600);

    const body = [message, '', '---', 'Name: ' + name, email ? 'Email: ' + email : null, topic ? 'Topic: ' + topic : null, page ? 'Page: ' + page : null]
      .filter((l) => l !== null).join('\n');
    const options = { name: 'Portfolio contact form' };
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) options.replyTo = email;
    MailApp.sendEmail(TO, 'Portfolio | ' + (topic || 'Message') + ' | ' + name, body, options);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

function doGet() {
  return reply({ ok: true, service: 'portfolio contact form' });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
