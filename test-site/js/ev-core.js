/* =========================================================
   EduView website — shared code for staff pages
   (login, roles, pages, drafts, history, photos, notices,
   gallery, activity log). Uses Firebase Auth + Firestore.
   Photos are kept inside Firestore (no paid Storage needed):
   each photo is one small WebP document in "media".
   ========================================================= */
import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  createUserWithEmailAndPassword, updatePassword, EmailAuthProvider, reauthenticateWithCredential }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, getDocFromCache,
  getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection, query, orderBy, limit, where, serverTimestamp, writeBatch }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { PREFIX, FIREBASE } from './ev-config.js?v=2';

export const app = initializeApp(FIREBASE);
export const auth = getAuth(app);
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
export { PREFIX };

const C = n => collection(db, PREFIX + n);
const D = (n, id) => doc(db, PREFIX + n, id);

/* ---------- roles ---------- */
export const ROLES = {
  super:  { lvl: 4, en: 'Super Admin', bn: 'সুপার অ্যাডমিন', what: 'Everything, including adding and removing people' },
  admin:  { lvl: 3, en: 'Admin', bn: 'অ্যাডমিন', what: 'Edit and publish pages, make new pages, restore old versions, see the activity log' },
  editor: { lvl: 2, en: 'Editor', bn: 'এডিটর', what: 'Edit and publish pages, notices, photos and the slideshow, and approve what teachers send' },
  poster: { lvl: 1, en: 'Teacher', bn: 'শিক্ষক', what: 'Send notices, gallery photos and slideshow photos — an Editor or Admin checks them before they go on the website' }
};
export const lvl = me => (me && me.active !== false && ROLES[me.role]) ? ROLES[me.role].lvl : 0;
export const can = {
  post: me => lvl(me) >= 1,
  edit: me => lvl(me) >= 2,
  admin: me => lvl(me) >= 3,
  users: me => lvl(me) >= 4
};

let ME = null;
/* Wait for the login state. Resolves {user, me} — me is the role profile or null. */
export function whoAmI() {
  return new Promise(res => {
    const off = onAuthStateChanged(auth, async user => {
      off();
      if (!user) { ME = null; localStorage.removeItem('ev_staff'); return res({ user: null, me: null }); }
      let me = null;
      try { const s = await getDoc(D('users', user.uid)); me = s.exists() ? { uid: user.uid, ...s.data() } : null; } catch (e) {}
      ME = me;
      if (lvl(me)) localStorage.setItem('ev_staff', '1'); else localStorage.removeItem('ev_staff');
      res({ user, me });
    });
  });
}
export const login = (email, pw) => signInWithEmailAndPassword(auth, email.trim(), pw);
export const logout = async () => { localStorage.removeItem('ev_staff'); await signOut(auth); };
export const resetPassword = email => sendPasswordResetEmail(auth, email.trim());
export async function changePassword(oldPw, newPw) {
  const u = auth.currentUser;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, oldPw));
  await updatePassword(u, newPw);
}
export function niceError(e) {
  const c = (e && e.code) || '';
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'Email or password is not correct.';
  if (/too-many-requests/.test(c)) return 'Too many tries. Please wait a few minutes and try again.';
  if (/network/.test(c)) return 'No internet connection. Please check and try again.';
  if (/email-already-in-use/.test(c)) return 'Someone already has an account with this email.';
  if (/weak-password/.test(c)) return 'The password must be at least 6 characters.';
  if (/invalid-email/.test(c)) return 'That email address does not look right.';
  if (/permission-denied/.test(c)) return 'You are not allowed to do this. Ask the Super Admin.';
  return (e && e.message) || 'Something went wrong. Please try again.';
}

/* ---------- first-time setup: the first person claims Super Admin ---------- */
export async function ownerExists() {
  try { return (await getDoc(D('meta', 'owner'))).exists(); } catch (e) { return true; }
}
export async function claimOwner(name) {
  const u = auth.currentUser;
  await setDoc(D('meta', 'owner'), { uid: u.uid, at: serverTimestamp() });
  await setDoc(D('users', u.uid), { email: u.email, name: name || u.email, role: 'super', active: true, at: serverTimestamp(), by: u.uid });
  await log('setup', 'Became the Super Admin');
}

/* ---------- people ---------- */
export async function listUsers() {
  const s = await getDocs(C('users'));
  return s.docs.map(d => ({ uid: d.id, ...d.data() })).sort((a, b) => (ROLES[b.role]?.lvl || 0) - (ROLES[a.role]?.lvl || 0) || String(a.name).localeCompare(b.name));
}
/* Creates the login with a second, separate Firebase connection so the Super Admin stays logged in. */
export async function addUser({ email, name, role, password }) {
  const tmp = initializeApp(FIREBASE, 'add-' + Date.now());
  try {
    const a2 = getAuth(tmp);
    const cred = await createUserWithEmailAndPassword(a2, email.trim(), password);
    await signOut(a2);
    await setDoc(D('users', cred.user.uid), { email: email.trim(), name: name.trim() || email.trim(), role, active: true, at: serverTimestamp(), by: auth.currentUser.uid });
    await log('user.add', `${name} (${ROLES[role].en})`);
    return cred.user.uid;
  } finally { await deleteApp(tmp); }
}
export async function updateUser(uid, data, note) {
  await updateDoc(D('users', uid), data);
  await log('user.change', note || '');
}

/* ---------- activity log ---------- */
export async function log(action, detail) {
  const u = auth.currentUser; if (!u) return;
  try { await addDoc(C('log'), { at: serverTimestamp(), uid: u.uid, name: (ME && ME.name) || u.email, action, detail: String(detail || '').slice(0, 300) }); } catch (e) {}
}
export async function listLog(n = 150) {
  const s = await getDocs(query(C('log'), orderBy('at', 'desc'), limit(n)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}

/* ---------- photos (media) ---------- */
const MAX_DOC = 900 * 1024;
export const bytesOf = d => Math.round((d.length - d.indexOf(',') - 1) * .75);
let WEBP = null;
export const canWebp = () => { if (WEBP === null) { const c = document.createElement('canvas'); c.width = c.height = 1; WEBP = c.toDataURL('image/webp').startsWith('data:image/webp'); } return WEBP; };
/* Draw an image (or part of it) to WebP, at most `max` px on the long side, and small enough to store. */
export function encode(img, { sx = 0, sy = 0, sw, sh, max = 1600, q = .8 } = {}) {
  sw = sw || img.naturalWidth || img.width; sh = sh || img.naturalHeight || img.height;
  let out, k = Math.min(1, max / Math.max(sw, sh)), qq = q;
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    out = c.toDataURL(canWebp() ? 'image/webp' : 'image/jpeg', qq);
    if (bytesOf(out) <= MAX_DOC) return { data: out, w: c.width, h: c.height, bytes: bytesOf(out), fmt: canWebp() ? 'WebP' : 'JPG' };
    if (qq > .6) qq -= .1; else k *= .8;
  }
  return { data: out, w: 0, h: 0, bytes: bytesOf(out), fmt: 'WebP' };
}
export const loadImg = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = typeof src === 'string' ? src : URL.createObjectURL(src); });
export async function fileToWebp(file, max = 1600) { return encode(await loadImg(file), { max }); }

const MAP = new Map(), REV = new Map(), SAVED = new Set();   // id → data, data → id, ids known to be stored
/* a photo's id is made from its content, so the same photo is only ever stored once */
async function hashId(data) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function putMedia(data, extra = {}) {
  if (REV.has(data) && SAVED.has(REV.get(data))) return REV.get(data);
  if (bytesOf(data) > MAX_DOC) throw new Error('This file is too big (over 900 KB).');
  const id = await hashId(data);
  if (!SAVED.has(id)) {
    let there = false; try { there = (await getDoc(D('media', id))).exists(); } catch (e) {}
    if (!there) await setDoc(D('media', id), { data, bytes: bytesOf(data), type: data.slice(5, data.indexOf(';')), at: serverTimestamp(), by: auth.currentUser.uid, ...extra });
  }
  MAP.set(id, data); REV.set(data, id); SAVED.add(id);
  return id;
}
export async function getMedia(id) {
  if (MAP.has(id)) return MAP.get(id);
  const r = D('media', id); let s;
  try { s = await getDocFromCache(r); } catch (e) { s = await getDoc(r); }
  if (!s.exists()) return null;
  const d = s.data().data; MAP.set(id, d); REV.set(d, id); SAVED.add(id); return d;
}
/* model → text for saving: every photo inside becomes a short "evm:ID" token */
const IMG_RE = /data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+/g;
export async function pack(model) {
  let s = JSON.stringify(model);
  const found = [...new Set(s.match(IMG_RE) || [])];
  for (const d of found) { const id = await putMedia(d); s = s.split(d).join('evm:' + id); }
  return s;
}
/* text → model, with photos filled back in */
export async function unpack(s) {
  if (!s) return null;
  if (typeof s !== 'string') return s;
  const ids = [...new Set((s.match(/evm:[a-z0-9]+/g) || []).map(t => t.slice(4)))];
  const got = await Promise.all(ids.map(id => getMedia(id).catch(() => null)));
  ids.forEach((id, i) => { if (got[i]) s = s.split('evm:' + id).join(got[i]); });
  return JSON.parse(s);
}

/* ---------- pages, drafts, history ---------- */
export async function listPages() {
  const s = await getDocs(C('pages'));
  return s.docs.filter(d => !d.id.startsWith('_')).map(d => ({ slug: d.id, title: d.data().title, updatedAt: d.data().updatedAt, updatedName: d.data().updatedName, template: d.data().template }));
}
export async function listDrafts() {
  const s = await getDocs(C('drafts'));
  return s.docs.filter(d => !d.id.startsWith('_')).map(d => ({ slug: d.id, title: d.data().title, template: d.data().template, menu: d.data().menu || null }));
}
export async function getPageDoc(slug, draft) {
  const s = await getDoc(D(draft ? 'drafts' : 'pages', slug));
  return s.exists() ? s.data() : null;
}
export async function loadModel(slug, draft) {
  let d = draft ? await getPageDoc(slug, true) : null;
  if (!d) d = await getPageDoc(slug, false);
  return d ? { model: await unpack(d.model), title: d.title, template: d.template, meta: d } : null;
}
const stamp = () => ({ updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid, updatedName: (ME && ME.name) || auth.currentUser.email });
export async function saveDraft(slug, model, title, template, extra = {}) {
  const s = await pack(model);
  await setDoc(D('drafts', slug), { model: s, title: title || '', template: template || '', ...extra, ...stamp() });
  return s;
}
export async function publish(slug, model, title, template, note, extra = {}) {
  const s = await pack(model);
  const b = writeBatch(db), st = stamp();
  b.set(D('pages', slug), { model: s, title: title || '', template: template || '', ...extra, ...st });
  b.set(D('drafts', slug), { model: s, title: title || '', template: template || '', ...extra, ...st });
  b.set(doc(C('versions')), { slug, model: s, title: title || '', note: note || '', at: serverTimestamp(), by: st.updatedBy, name: st.updatedName });
  await b.commit();
  if (!slug.startsWith('_')) await log('page.publish', `${title || slug}${note ? ' — ' + note : ''}`);
}
/* Change the published page AND any unpublished draft the same way (used by the simple posting page),
   so a quick change never throws away someone's editor work. `base` is used if nothing is published yet. */
export async function changeLiveAndDraft(slug, fn, base, action, note) {
  const [live, draft] = await Promise.all([getPageDoc(slug, false), getPageDoc(slug, true)]);
  const lm = live ? await unpack(live.model) : JSON.parse(JSON.stringify(base));
  fn(lm);
  const s = await pack(lm), st = stamp(), b = writeBatch(db), title = (live && live.title) || '', template = (live && live.template) || '';
  b.set(D('pages', slug), { model: s, title, template, ...st });
  if (draft) { const dm = await unpack(draft.model); fn(dm); b.set(D('drafts', slug), { model: await pack(dm), title: draft.title || title, template: draft.template || template, ...st }); }
  b.set(doc(C('versions')), { slug, model: s, title, note: note || '', at: serverTimestamp(), by: st.updatedBy, name: st.updatedName });
  await b.commit();
  await log(action || 'page.publish', note || '');
  return lm;
}
export async function discardDraft(slug) { await deleteDoc(D('drafts', slug)); }
export async function deletePage(slug, title) {
  await deleteDoc(D('pages', slug)); try { await deleteDoc(D('drafts', slug)); } catch (e) {}
  await log('page.delete', title || slug);
}
export async function listVersions(slug, n = 30) {
  const s = await getDocs(query(C('versions'), where('slug', '==', slug), limit(60)));
  return s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.at?.seconds || 0) - (a.at?.seconds || 0)).slice(0, n);
}

/* ---------- notices ---------- */
const isoToday = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export { isoToday };
export async function listNotices(n = 100) {
  const s = await getDocs(query(C('notices'), orderBy('sort', 'desc'), limit(n)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}
/* file: {kind:'link', url} or {kind:'media', id, type} or null */
export async function addNotice({ title, date, file }, author) {
  const u = auth.currentUser, dt = date || isoToday();
  const r = await addDoc(C('notices'), { title, date: dt, sort: dt + '|' + new Date().toISOString(), file: file || null, at: serverTimestamp(), by: u.uid, name: author || (ME && ME.name) || u.email });
  await log('notice.add', title);
  return r.id;
}
export async function updateNotice(id, data) {
  if (data.date) data.sort = data.date + '|' + new Date().toISOString();
  await updateDoc(D('notices', id), data);
  await log('notice.change', data.title || '');
}
export async function removeNotice(n) { await deleteDoc(D('notices', n.id)); await log('notice.remove', n.title); }

/* ---------- gallery ---------- */
export async function listGallery(n = 200) {
  const s = await getDocs(query(C('gallery'), orderBy('at', 'desc'), limit(n)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}
export async function addPhoto({ src, caption }, author) {
  const u = auth.currentUser;
  if (src.startsWith('data:') && bytesOf(src) > MAX_DOC) throw new Error('Photo too big');
  await addDoc(C('gallery'), { src, caption: caption || '', at: serverTimestamp(), by: u.uid, name: author || (ME && ME.name) || u.email });
}

/* ---------- review: what teachers send waits here until an Editor or Admin approves it ----------
   type 'notice' → data {title,date,file} · 'photo' → data {src,caption} · 'slide' → data {img,eb} */
export async function submit(type, data, note) {
  const u = auth.currentUser;
  await addDoc(C('pending'), { type, data, status: 'pending', reason: '', at: serverTimestamp(), by: u.uid, name: (ME && ME.name) || u.email });
  await log('review.send', note || type);
}
const byTime = (a, b) => (b.at?.seconds || 0) - (a.at?.seconds || 0);
export async function listMine() {   // a teacher's own items (waiting or not approved)
  const s = await getDocs(query(C('pending'), where('by', '==', auth.currentUser.uid)));
  return s.docs.map(d => ({ id: d.id, ...d.data() })).sort(byTime);
}
export async function listPending() {  // for Editors and Admins
  const s = await getDocs(query(C('pending'), where('status', '==', 'pending')));
  return s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => -byTime(a, b));
}
export async function withdraw(p) { await deleteDoc(D('pending', p.id)); }
/* approve: put it on the website, then remove it from the waiting list.
   For a slideshow photo, `base` is the homepage as it is now (used if the homepage was never published). */
export async function approve(p, base) {
  const d = p.data || {};
  if (p.type === 'notice') await addNotice({ title: d.title, date: d.date, file: d.file || null }, p.name);
  else if (p.type === 'photo') await addPhoto({ src: d.src, caption: d.caption }, p.name);
  else if (p.type === 'slide') await changeLiveAndDraft('home', m => { if (!Array.isArray(m.slides) || !m.slides.length) m.slides = JSON.parse(JSON.stringify(base.slides || [])); m.slides.push({ img: d.img, eb: d.eb || 'NASCD', t: '', p: '', b: [] }); }, base, 'slides.change', 'Approved slideshow photo from ' + p.name);
  await deleteDoc(D('pending', p.id));
  await log('review.approve', `${p.type} from ${p.name}: ${d.title || d.caption || d.eb || ''}`);
}
export async function reject(p, reason) {
  await updateDoc(D('pending', p.id), { status: 'rejected', reason: String(reason || '').slice(0, 300) });
  await log('review.reject', `${p.type} from ${p.name}${reason ? ' — ' + reason : ''}`);
}
export async function removePhoto(p) { await deleteDoc(D('gallery', p.id)); await log('photo.remove', p.caption || 'photo'); }

/* ---------- first-time content: copy what is on the website now ---------- */
export async function seedIfEmpty(notices, photos) {
  const [n, g] = await Promise.all([getDocs(query(C('notices'), limit(1))), getDocs(query(C('gallery'), limit(1)))]);
  const u = auth.currentUser, nm = (ME && ME.name) || u.email, b = writeBatch(db);
  let k = 0;
  if (n.empty) notices.forEach((x, i) => { b.set(doc(C('notices')), { title: x.title, date: x.date, sort: x.date + '|' + String(i).padStart(3, '0'), file: x.file || null, at: serverTimestamp(), by: u.uid, name: nm }); k++; });
  if (g.empty) photos.forEach((x, i) => { b.set(doc(C('gallery')), { src: x.src, caption: x.caption, at: new Date(Date.now() - i * 1000), by: u.uid, name: nm }); k++; });
  if (k) await b.commit();
  return k;
}
