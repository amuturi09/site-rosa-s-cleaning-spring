(function () {
  var d = document, h = d.documentElement, data = {};
  try { data = JSON.parse(d.getElementById('biz').textContent); } catch (e) {}

  var intro = d.getElementById('intro');
  if (intro && !h.classList.contains('seen')) {
    try { sessionStorage.setItem('seen', '1'); } catch (e) {}
    var bye = function () { intro.classList.add('bye'); setTimeout(function () { intro.remove(); }, 800); };
    intro.addEventListener('click', bye);
    setTimeout(bye, 2900);
  }

  var top = d.querySelector('.top');
  var onScroll = function () { if (top) top.classList.toggle('solid', window.scrollY > 40); };
  addEventListener('scroll', onScroll, {passive: true}); onScroll();

  function count(el) {
    var end = parseFloat(el.getAttribute('data-count')), dec = +(el.getAttribute('data-dec') || 0), t0 = null;
    if (h.classList.contains('shot')) { el.textContent = end.toFixed(dec); return; }
    function step(t) {
      t0 = t0 || t; var k = Math.min(1, (t - t0) / 1200); k = 1 - Math.pow(1 - k, 3);
      el.textContent = (end * k).toFixed(dec); if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var els = d.querySelectorAll('.reveal, [data-count]');
  if ('IntersectionObserver' in window && !h.classList.contains('shot')) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in'); if (e.target.hasAttribute('data-count')) count(e.target); io.unobserve(e.target);
      });
    }, {threshold: 0.12});
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('in'); if (el.hasAttribute('data-count')) count(el); });

  // "Open now · closes 6 PM", in the business's own time zone
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var ES = h.lang === 'es', DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var T = ES ? {h24: 'Abierto las 24 horas', open: 'Abierto ahora · cierra ', closed: 'Cerrado · abre ', tomorrow: ' mañana'}
             : {h24: 'Open 24 hours', open: 'Open now · closes ', closed: 'Closed · opens ', tomorrow: ' tomorrow'};
  function fmt(hh, mm) { var ap = hh >= 12 && hh < 24 ? 'PM' : 'AM', x = hh % 12 || 12; return x + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + ' ' + ap; }
  var periods = data.periods || [], now = new Date();
  var local = data.utc_offset == null ? now : new Date(now.getTime() + (data.utc_offset + now.getTimezoneOffset()) * 60000);
  var W = 10080, nowMin = local.getDay() * 1440 + local.getHours() * 60 + local.getMinutes(), status = null;
  function at(t) { return t.day * 1440 + (t.hour || 0) * 60 + (t.minute || 0); }
  periods.forEach(function (p) {
    if (!p.open) return;
    if (!p.close) { status = {open: true, text: T.h24}; return; }
    var o = at(p.open), c = at(p.close); if (c <= o) c += W;
    if ((nowMin >= o && nowMin < c) || (nowMin + W >= o && nowMin + W < c)) status = {open: true, text: T.open + fmt(p.close.hour || 0, p.close.minute || 0)};
  });
  if (!status && periods.length) {
    var best = null;
    periods.forEach(function (p) {
      if (!p.open) return;
      var wait = (at(p.open) - nowMin + W) % W;
      if (!best || wait < best.wait) best = {wait: wait, t: p.open};
    });
    if (best) {
      var today = local.getDay(), day = '';
      if (best.t.day !== today || best.wait > 1440) day = best.t.day === (today + 1) % 7 ? T.tomorrow : ' ' + (ES ? DIAS : DAYS)[best.t.day];
      status = {open: false, text: T.closed + fmt(best.t.hour || 0, best.t.minute || 0) + day};
    }
  }
  d.querySelectorAll('[data-open]').forEach(function (el) {
    if (!status) return;
    el.innerHTML = '<i class="dot"></i>' + status.text; el.classList.toggle('closed', !status.open); el.hidden = false;
  });
  var dayName = DAYS[local.getDay()];
  d.querySelectorAll('[data-day]').forEach(function (el) { if (el.getAttribute('data-day') === dayName) el.classList.add('now'); });
  d.querySelectorAll('[data-today]').forEach(function (el) {
    var row = d.querySelector('[data-hours="' + dayName + '"]'); if (row) el.textContent = row.getAttribute('data-text');
  });

  // the language switch remembers the choice (Spanish-speaking phones start in Spanish: see HEAD_JS)
  d.querySelectorAll('[data-lang]').forEach(function (a) {
    a.addEventListener('click', function () { try { localStorage.setItem('lang', a.getAttribute('data-lang')); } catch (e) {} });
  });

  // "Text it, it's live": the owner's latest update, from notice.json, until its last day
  var box = d.querySelector('[data-notice]');
  if (box && window.fetch) {
    fetch('notice.json?t=' + Date.now(), {cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : {}; }).then(function (n) {
      var text = (ES && n.text_es) || n.text;
      if (!text) return;
      var today = local.getFullYear() + '-' + ('0' + (local.getMonth() + 1)).slice(-2) + '-' + ('0' + local.getDate()).slice(-2);
      if (n.until && today > n.until) return;
      box.textContent = text; box.hidden = false;
      h.style.setProperty('--nh', box.offsetHeight + 'px');     // the home page's pinned menu sits under it
    }).catch(function () {});
  }

  // "Ask us": the button that answers customers' questions. askus.json names it; empty means off.
  if (window.fetch && !h.classList.contains('shot')) {
    fetch('askus.json', {cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : {}; }).then(function (a) {
      if (!a.src || !a.biz) return;
      var s = d.createElement('script');
      s.src = a.src; s.async = true; s.setAttribute('data-biz', a.biz);
      var dock = d.querySelector('.dock');                       // phones: sit above the call / directions dock
      if (dock && dock.offsetHeight) s.setAttribute('data-bottom', dock.offsetHeight + 4);
      if (d.querySelector('.offer-chip')) s.setAttribute('data-side', 'left');   // drafts: the offer stays on the right
      d.body.appendChild(s);
    }).catch(function () {});
  }

  var sheet = d.getElementById('offer');
  d.querySelectorAll('[data-offer]').forEach(function (b) { b.addEventListener('click', function () { sheet.hidden = false; }); });
  if (sheet) sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.closest('.x')) sheet.hidden = true; });
})();
