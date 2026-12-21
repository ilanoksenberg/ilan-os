// Small progressive enhancements: mobile menu, expandable cards, "More projects" and the contact form.
// Without JavaScript the cards show their summaries and the rest of the site still works.
(function () {
  // Mobile menu
  var menuBtn = document.querySelector('.menu-btn');
  var links = document.getElementById('nav-links');
  if (menuBtn && links) {
    menuBtn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    links.addEventListener('click', function (e) {
      if (e.target.closest('a')) { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
    });
  }

  // Expandable product cards: one open at a time, spans the full row.
  var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  function setOpen(card, open) {
    var head = card.querySelector('.card-head');
    var body = card.querySelector('.card-body');
    card.classList.toggle('open', open);
    head.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
  }
  cards.forEach(function (card) {
    card.querySelector('.card-head').addEventListener('click', function () {
      var willOpen = !card.classList.contains('open');
      cards.forEach(function (c) { if (c !== card) setOpen(c, false); });
      setOpen(card, willOpen);
      if (willOpen) {
        var top = card.getBoundingClientRect().top;
        if (top < 70 || top > window.innerHeight * 0.6) card.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    });
  });
  if (cards[0] && window.matchMedia('(min-width: 641px)').matches) setOpen(cards[0], true);

  // More projects
  var moreBtn = document.getElementById('more-btn');
  var grid = document.querySelector('.cards');
  if (moreBtn && grid) {
    moreBtn.addEventListener('click', function () {
      var show = grid.getAttribute('data-more') === 'closed';
      grid.setAttribute('data-more', show ? 'open' : 'closed');
      moreBtn.textContent = show ? moreBtn.dataset.fewer : moreBtn.dataset.more;
      moreBtn.setAttribute('aria-expanded', String(show));
    });
  }

  // Contact form: posts to a form endpoint when one is configured, else opens WhatsApp with the message.
  var form = document.getElementById('contact-form');
  if (form) {
    var status = document.getElementById('form-status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var name = (data.get('name') || '').toString().trim();
      var msg = (data.get('message') || '').toString().trim();
      if (!name || !msg) { status.textContent = form.dataset.required; return; }
      if (data.get('_honey')) return; // bots fill the hidden field
      var topic = (data.get('topic') || '').toString();
      var email = (data.get('email') || '').toString().trim();
      var mailto = 'mailto:' + form.dataset.email + '?subject=' + encodeURIComponent('Portfolio | ' + topic + ' | ' + name) +
        '&body=' + encodeURIComponent(msg + '\n\n' + name + (email ? '\n' + email : ''));
      var wa = form.dataset.wa + '?text=' + encodeURIComponent(name + ' · ' + topic + (email ? ' · ' + email : '') + '\n\n' + msg);
      function link(href, text, blank) {
        var a = document.createElement('a');
        a.href = href; a.className = 'status-wa'; a.textContent = text;
        if (blank) { a.target = '_blank'; a.rel = 'noopener'; }
        return a;
      }
      var endpoint = form.dataset.endpoint;
      if (!endpoint) { // no backend configured: hand the message to the visitor's email app
        window.location.href = mailto;
        status.textContent = form.dataset.mailOpened + ' ';
        status.appendChild(link(wa, form.dataset.waSend, true));
        return;
      }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      status.textContent = form.dataset.sending;
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 20000);
      // A plain-text body keeps this a simple request (no CORS preflight), which Apps Script accepts.
      fetch(endpoint, { method: 'POST', body: JSON.stringify({ name: name, email: email, topic: topic, message: msg, page: location.href, _honey: '' }), signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
        .then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || 'rejected'); form.reset(); form.classList.add('sent'); status.textContent = form.dataset.sent; })
        .catch(function () {
          status.textContent = form.dataset.error + ' ';
          status.appendChild(link(wa, form.dataset.waSend, true));
        })
        .then(function () { clearTimeout(timer); btn.disabled = false; });
    });
  }
})();

// "Inside the product": tabs that swap the screen.
(function () {
  document.querySelectorAll('.story').forEach(function (st) {
    var tabs = Array.prototype.slice.call(st.querySelectorAll('[role="tab"]'));
    function select(i, focus) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tabs[i].focus();
      tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i, false); });
      t.addEventListener('keydown', function (e) {
        var rtl = document.documentElement.dir === 'rtl';
        var next = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
        if (next) { e.preventDefault(); select((i + next + tabs.length) % tabs.length, true); }
      });
    });
  });
})();
