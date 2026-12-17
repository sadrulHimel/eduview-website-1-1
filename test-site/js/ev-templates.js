/* Page templates — used by "+ New page" in the editor and for menu pages
   that have not been made yet. Everything inside can be changed in the editor. */
export const MENU_GROUPS = ['At a Glance', 'Administration', 'Academic', 'Gallery', '(Main menu)', '(Not in the menu)'];

/* the pages already in the menu, with their names */
export const KNOWN = {
  'about': 'About NASCD', 'why-nascd': 'Why Study Here', 'achievements': 'Achievements', 'news-events': 'News & Events',
  'governing-body': 'Governing Body', 'leadership-message': 'Chairman & Principal', 'faculty': 'Our Faculty', 'staff': 'Staff Information',
  'admission': 'Admission', 'academic-calendar': 'Academic Calendar', 'class-routine': 'Class Routine', 'syllabus': 'Syllabus',
  'nctb-books': 'NCTB Books', 'exam-results': 'Exam Results', 'notices': 'Notices', 'gallery-photos': 'Photo Gallery',
  'gallery-videos': 'Videos', 'magazine': 'Magazine', 'contact': 'Contact Us'
};
/* menu pages that work straight away, before anyone edits them */
export const AUTO = { 'notices': 'notices', 'gallery-photos': 'gallery', 'contact': 'contact' };

const P = '/image/hero-nascd2.webp';
const head = (t, sub) => `<nav class="crumb"><a href="index.html">Home</a><span>›</span><span>${t}</span></nav><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}`;
export const TEMPLATES = [
  { id: 'text', name: 'Text page', desc: 'A title and a few paragraphs',
    html: t => `<section class="sec"><div class="sh"><h2>${t}</h2></div><div class="story"><p>Write something here. In the editor, click this text to change it, or double-click to type straight on the page.</p><p>You can add more sections from the “Add” tab: photos, announcements, buttons, numbers and galleries.</p></div></section>` },
  { id: 'photo', name: 'Photo + text', desc: 'A story with a photo beside it',
    html: t => `<section class="sec"><div class="sh"><h2>${t}</h2></div><div class="welcome"><div class="story"><p>Tell visitors about this part of NASCD.</p><p>Click the photo on the right to change it.</p></div><div class="ev-img"><img src="${P}" alt="" style="width:100%;border-radius:18px;aspect-ratio:4/3;object-fit:cover;display:block"/></div></div></section>` },
  { id: 'people', name: 'People', desc: 'Cards with photo, name and post — for faculty, staff, governing body',
    html: () => `<section class="sec"><div class="sh"><h2>Our people</h2><p>Click a photo or name to change it. Use Copy to add more cards.</p></div><div class="people">${[['Name of the person', 'Post / Designation'], ['Name of the person', 'Post / Designation'], ['Name of the person', 'Post / Designation'], ['Name of the person', 'Post / Designation']].map(x => `<div class="lead"><img src="${P}" alt="" style="width:64px;height:64px;border-radius:50%;object-fit:cover;flex-shrink:0;display:block"/><div><div class="r">${x[1]}</div><h4>${x[0]}</h4><p>Subject or department</p></div></div>`).join('')}</div></section>` },
  { id: 'notices', name: 'All notices', desc: 'Every notice, newest first — fills itself',
    html: () => `<section class="sec"><div data-ev="notices-all"><p class="nempty">Loading notices…</p></div></section>` },
  { id: 'gallery', name: 'Photo gallery', desc: 'Every gallery photo — fills itself',
    html: () => `<section class="sec"><div class="gal gal-all" data-ev="gallery-all"></div></section>` },
  { id: 'contact', name: 'Contact', desc: 'Address, phone, email and a map',
    html: () => `<section class="sec"><div class="contact"><div class="story"><h3>Office address</h3><p>Navy Anchorage School and College Dhaka<br/>Khilkhet Naval Area, Namapara, Khilkhet, Dhaka-1229</p><h3>Phone</h3><p><a href="tel:01769714061">01769714061</a></p><h3>Email</h3><p><a href="mailto:anchoragedhaka@gmail.com">anchoragedhaka@gmail.com</a></p><h3>Office hours</h3><p>Write the office days and times here.</p></div><div class="mapbox"><iframe title="Map" loading="lazy" src="https://www.google.com/maps?q=Navy+Anchorage+School+and+College+Dhaka&amp;output=embed"></iframe></div></div></section>` },
  { id: 'blank', name: 'Empty page', desc: 'Only a title — build it yourself',
    html: () => `<section class="sec"><div class="story"><p>Use the “Add” tab to put sections on this page.</p></div></section>` }
];
export const pageHead = head;
/* a whole new page model from a template */
export function newModel(templateId, title, sub) {
  const t = TEMPLATES.find(x => x.id === templateId) || TEMPLATES[0];
  return { html: { '.phead-in': head(title, sub || ''), '.wrap': t.html(title) }, title };
}
export const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
