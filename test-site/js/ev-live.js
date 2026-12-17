/* =========================================================
   EduView website — page loader for visitors.
   1. reads the published page from Firestore (small web
      requests, no big library), 2. fills in photos (kept in
      the browser's cache after the first visit), 3. shows the
      newest notices and gallery photos, 4. starts main.js.
   Inside the editor (?edit) it shows the unpublished draft.
   ========================================================= */
import { PREFIX, FIREBASE, DIARY_URL } from './ev-config.js?v=2';

const KEY = FIREBASE.apiKey;
const BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
const Q = location.search, EDIT = /[?&](edit|preview)\b/.test(Q), EDITING = /[?&]edit\b/.test(Q), RAW = /[?&]raw\b/.test(Q);
const file = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
export const SLUG = (file === '' || file === 'index.html' || file === 'index') ? 'home' : file.replace(/\.html$/, '').toLowerCase().replace(/[^a-z0-9-]/g, '');
const IS_HOME = SLUG === 'home';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = iso => { const d = new Date(iso + 'T00:00'); return isNaN(d) ? iso : String(d.getDate()).padStart(2, '0') + ' ' + MON[d.getMonth()]; };
const fmtLong = iso => { const d = new Date(iso + 'T00:00'); return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };

/* ---------- tiny Firestore reader ---------- */
function val(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('mapValue' in v) return dec(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  return null;
}
function dec(f) { const o = {}; for (const k in (f || {})) o[k] = val(f[k]); return o; }
async function rget(col, id) {
  const r = await fetch(`${BASE}/${PREFIX}${col}/${id}?key=${KEY}`);
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw new Error('read ' + r.status);
  return dec((await r.json()).fields);
}
async function rlist(col, field, n) {
  const r = await fetch(`${BASE}:runQuery?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: PREFIX + col }], orderBy: [{ field: { fieldPath: field }, direction: 'DESCENDING' }], limit: n } }) });
  if (!r.ok) return null;
  return (await r.json()).filter(x => x.document).map(x => ({ id: x.document.name.split('/').pop(), ...dec(x.document.fields) }));
}
/* photos never change once saved, so each one is downloaded only once per browser */
export async function media(id) {
  const k = new URL('/__evm/' + PREFIX + id, location.origin).href;
  let c = null;
  try { c = await caches.open('ev-media-v1'); const hit = await c.match(k); if (hit) return await hit.text(); } catch (e) {}
  const d = await rget('media', id);
  if (d && d.data && c) { try { await c.put(k, new Response(d.data)); } catch (e) {} }
  return d && d.data;
}
async function unpackText(s) {
  if (!s) return null;
  const ids = [...new Set((s.match(/evm:[a-z0-9]+/g) || []).map(t => t.slice(4)))];
  const got = await Promise.all(ids.map(id => media(id).catch(() => null)));
  ids.forEach((id, i) => { if (got[i]) s = s.split('evm:' + id).join(got[i]); });
  return JSON.parse(s);
}
export const api = { rget, rlist, media, unpackText };

/* ---------- show content ---------- */
function applyModel(s) {
  for (const sel in (s.html || {})) { const el = document.querySelector(sel); if (el) el.innerHTML = s.html[sel]; }
  if (s.vars) for (const v in s.vars) document.documentElement.style.setProperty(v, s.vars[v]);
  if (s.font) {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + s.font.replace(/ /g, '+') + ':wght@600;700;800&display=swap';
    document.head.appendChild(l); document.documentElement.style.setProperty('--head', `'${s.font}',Georgia,serif`);
  }
  if (s.title) { const h = document.querySelector('.phead h1'); if (h && !s.html?.['.phead']) h.textContent = s.title; }
}
export const noticeHref = n => !n.file ? 'notices.html' : n.file.kind === 'link' ? n.file.url : 'notice.html?id=' + encodeURIComponent(n.id);
const ext = n => n.file && (n.file.kind === 'link' || n.file.kind === 'media') ? ' target="_blank" rel="noopener"' : '';
function showNotices(list) {
  if (!list) return;
  const tl = document.querySelector('.tl');
  if (tl && list.length) tl.innerHTML = list.slice(0, 5).map(n => `<li><time>${esc(fmtDate(n.date))}</time><p>${esc(n.title)}</p><a href="${esc(noticeHref(n))}"${ext(n)}>View Notice →</a></li>`).join('');
  const tk = document.querySelector('.nstrip-in a');
  if (tk && list[0]) { tk.textContent = `${list[0].title} · ${fmtDate(list[0].date)} →`; tk.setAttribute('href', noticeHref(list[0])); if (ext(list[0])) { tk.target = '_blank'; tk.rel = 'noopener'; } }
  document.querySelectorAll('[data-ev="notices-all"]').forEach(box => {
    box.innerHTML = list.length ? `<ul class="nlist">${list.map(n => `<li><div class="nd"><b>${esc(fmtDate(n.date).split(' ')[0])}</b><small>${esc(fmtDate(n.date).split(' ')[1] || '')}</small></div><div class="nt"><p>${esc(n.title)}</p><small>${esc(fmtLong(n.date))}</small></div>${n.file ? `<a class="btn c" href="${esc(noticeHref(n))}"${ext(n)}>View</a>` : ''}</li>`).join('')}</ul>`
      : '<p class="nempty">No notices yet.</p>';
  });
}
function showGallery(list) {
  if (!list || !list.length) return;
  const tile = p => `<figure class="tile"><img src="${esc(p.src)}" alt="${esc(p.caption)}" loading="lazy"/><figcaption>${esc(p.caption)}</figcaption></figure>`;
  const g = document.querySelector('[data-ev-auto="gallery"]') || (IS_HOME && document.querySelector('.gal:not([data-ev])'));
  if (g) { g.setAttribute('data-ev-auto', 'gallery'); g.innerHTML = list.slice(0, 8).map(tile).join(''); }
  document.querySelectorAll('[data-ev="gallery-all"]').forEach(box => { box.innerHTML = list.map(tile).join(''); });
}
function fixLinks() {
  document.querySelectorAll('a').forEach(a => {
    if (/diary/i.test(a.textContent) && (a.getAttribute('href') || '#') === '#') { a.href = DIARY_URL; a.target = '_blank'; a.rel = 'noopener'; }
    if (/^\s*login\s*$/i.test(a.textContent) && (a.getAttribute('href') || '#') === '#') a.href = '/admin/';
  });
}
function editButton() {
  if (EDIT || window.top !== window || !localStorage.getItem('ev_staff')) return;
  const b = document.createElement('a');
  b.href = '/admin/editor.html?page=' + SLUG; b.id = 'ev-editbtn';
  b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>Edit this page';
  b.style.cssText = 'position:fixed;left:18px;bottom:18px;z-index:80;display:flex;gap:8px;align-items:center;background:#5b4cf0;color:#fff;font:700 14px system-ui,sans-serif;padding:11px 16px;border-radius:30px;box-shadow:0 8px 24px rgba(91,76,240,.4);text-decoration:none';
  document.body.appendChild(b);
}
function runMain() {
  return new Promise(res => { const s = document.createElement('script'); s.src = '/js/main.js?v=2'; s.onload = s.onerror = res; document.body.appendChild(s); });
}

/* ---------- start ---------- */
const timeout = ms => new Promise(r => setTimeout(() => r('timeout'), ms));
/* pages that only borrow the reader (notice.html, admin) set window.__EV_LIB first */
if (!window.__EV_LIB) window.__EV_READY = (async () => {
  if (!EDITING) { const st = document.createElement('style'); st.textContent = '.ev-hidden{display:none!important}'; document.head.appendChild(st); }
  fixLinks();
  let model = null, pageInfo = null;
  if (!RAW) {
    const work = (async () => {
      const core = EDIT ? import('./ev-core.js?v=2').then(async c => { await c.whoAmI(); window.__EVCORE = c; return c; }) : null;
      const read = slug => EDIT ? core.then(c => c.loadModel(slug, true)).catch(e => (console.warn(e), null))
        : rget('pages', slug).then(async d => d && ({ model: await unpackText(d.model), title: d.title, template: d.template })).catch(() => null);
      const [page, notices, gallery, site] = await Promise.all([
        read(SLUG),
        rlist('notices', 'sort', 100).catch(() => null),
        rlist('gallery', 'at', IS_HOME ? 8 : 300).catch(() => null),
        read('_site')
      ]);
      return { page, notices, gallery, site };
    })();
    let r = await Promise.race([work, timeout(EDIT ? 20000 : 5000)]);
    if (r === 'timeout') r = { page: null, notices: null, gallery: null, site: null };
    {
      if (window.__EV_BEFORE) await window.__EV_BEFORE(r);          // page.html: built-in pages
      pageInfo = r.page; model = r.page && r.page.model;
      const site = r.site && r.site.model;
      if (site) applyModel(site);                                    // header, footer, colours, menu: same on every page
      if (model) { model.title = model.title || (r.page && r.page.title); applyModel(model); }
      window.__SITE = site || null;
      if (site && Array.isArray(site.menu)) window.__EV_MENU = site.menu;
      showNotices(r.notices); showGallery(r.gallery);
      window.__EV_DATA = r;
    }
  }
  window.__EV_SHOW = { showNotices, showGallery };
  window.__SAVED = model; window.__EDIT = EDITING; window.__PAGE = pageInfo; window.__SLUG = SLUG;
  fixLinks();
  document.documentElement.classList.remove('ev-wait');
  await runMain();
  editButton();
  return true;
})();
