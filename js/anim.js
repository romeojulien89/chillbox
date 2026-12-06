// Animations du site : diaporama du triangle « play », apparitions au défilement, relief, confettis.
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

// ---------- diaporama dans le triangle ----------
const diapos = $$('.tri-photo .diapo'), legendes = $$('.diapo-legende span'), slogan = $$('.accueil .slogan span');
let iDiapo = 0;
function montrerDiapo(i) {
  diapos.forEach((d, k) => d.classList.toggle('actif', k === i));
  legendes.forEach((l, k) => l.classList.toggle('on', k === i));
  slogan.forEach((s, k) => s.classList.toggle('brille', k === i - 1));
}
if (diapos.length) {
  $('.tri-photo').classList.add('anime');
  montrerDiapo(0);
  setInterval(() => { if (!document.hidden) { iDiapo = (iDiapo + 1) % diapos.length; montrerDiapo(iDiapo); } }, 4500);
}

// ---------- petits triangles qui flottent ----------
const part = $('.particules');
if (part && !calme) {
  for (let i = 0; i < 16; i++) {
    const t = document.createElement('i');
    t.style.cssText = `left:${Math.random() * 100}%;--t:${8 + Math.random() * 18}px;--d:${12 + Math.random() * 14}s;--r:${-Math.random() * 20}s;--o:${.12 + Math.random() * .3}`;
    part.appendChild(t);
  }
}

// ---------- le triangle suit la souris et le défilement ----------
const scene = $('.scene-play');
if (scene && !calme) {
  let mx = 0, my = 0, sy = 0, enCours = false;
  const maj = () => { enCours = false; scene.style.transform = `translate3d(${mx * 14}px, ${my * 10 + sy * .12}px, 0) rotate(${mx * 1.5}deg)`; };
  const demande = () => { if (!enCours) { enCours = true; requestAnimationFrame(maj); } };
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; demande(); }, { passive: true });
  addEventListener('scroll', () => { sy = Math.min(scrollY, innerHeight); demande(); }, { passive: true });
  scene.style.transition = 'transform .6s cubic-bezier(.22,1,.36,1)';
}

// ---------- menu compact au défilement ----------
const coin = $('.coin');
addEventListener('scroll', () => coin && coin.classList.toggle('compact', scrollY > 60), { passive: true });

// ---------- apparitions au défilement ----------
if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('js-anim');
  const marquer = (sel, type = 'monte', pas = 0) => $$(sel).forEach((el, i) => {
    if (el.closest('.accueil') || el.dataset.a) return;
    el.dataset.a = type;
    if (pas) el.style.setProperty('--delai', `${(i % 6) * pas}s`);
  });
  marquer('.bande .plaque', 'gauche');
  marquer('.bande .titre-section'); marquer('.bande .trait'); marquer('.bande .intro');
  marquer('.box-visuel', 'zoom'); marquer('.cotes .cote', 'monte', .12); marquer('.equip li', 'monte', .07);
  marquer('.exp', 'monte', .15); marquer('.entete-galerie .fleches', 'droite');
  marquer('.offre', 'tourne', .15); marquer('.bon', 'monte', .1); marquer('.extras', 'zoom'); marquer('.etape-site', 'monte', .12);
  marquer('#disponibilites .etape', 'zoom'); marquer('#e-formule', 'monte');
  marquer('.carte-form', 'droite'); marquer('.puces-tri li', 'gauche', .1);
  marquer('.avis-moyenne', 'monte'); marquer('.pied-site img', 'zoom'); marquer('.pied-site .grille-pied > div', 'droite');
  const io = new IntersectionObserver(entrees => entrees.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('vu'); compter(e.target); io.unobserve(e.target); }
  }), { threshold: .15, rootMargin: '0px 0px -40px 0px' });
  $$('[data-a]').forEach(el => io.observe(el));
  // avis chargés après coup
  const liste = $('#avis-liste');
  if (liste) new MutationObserver(() => $$('.avis-carte:not([data-a])').forEach((c, i) => { c.dataset.a = 'monte'; c.style.setProperty('--delai', `${(i % 3) * .12}s`); io.observe(c); })).observe(liste, { childList: true });
}

// ---------- compteurs (6 personnes, 100 %, 30 000 F…) ----------
function compter(racine) {
  const cibles = [...racine.querySelectorAll('.cote b, .montant')];
  if (racine.matches && racine.matches('.cote')) cibles.push(racine.querySelector('b'));
  for (const el of new Set(cibles.filter(Boolean))) {
    const m = el.textContent.match(/^(\d+(?:[  ]\d{3})*)(.*)$/);
    if (!m || el.dataset.compte || calme) continue;
    const fin = Number(m[1].replace(/\D/g, '')), suite = m[2]; if (!fin || /^[,.]/.test(suite)) continue;
    el.dataset.compte = '1';
    const t0 = performance.now(), duree = 1200;
    const pas = now => {
      const k = Math.min(1, (now - t0) / duree), v = Math.round(fin * (1 - Math.pow(1 - k, 3)));
      el.textContent = (fin >= 1000 ? v.toLocaleString('fr-FR').replace(/ | /g, ' ') : v) + suite;
      if (k < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  }
}

// ---------- cartes en relief (souris) ----------
if (!calme) $$('.exp, .offre').forEach(c => {
  c.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-6px)`;
  });
  c.addEventListener('pointerleave', () => { c.style.transform = ''; });
});

// ---------- galerie : photo du centre + défilement automatique ----------
const gal = $('#galerie-defile');
if (gal) {
  const figs = [...gal.querySelectorAll('figure')];
  const centre = () => {
    const mid = gal.getBoundingClientRect().left + gal.clientWidth / 2;
    let best = null, d = Infinity;
    for (const f of figs) { const r = f.getBoundingClientRect(), dd = Math.abs(r.left + r.width / 2 - mid); if (dd < d) { d = dd; best = f; } }
    figs.forEach(f => f.classList.toggle('centre', f === best));
  };
  gal.addEventListener('scroll', () => requestAnimationFrame(centre), { passive: true });
  centre();
  let pause = false, visible = false;
  ['pointerenter', 'touchstart', 'focusin'].forEach(ev => gal.addEventListener(ev, () => { pause = true; }, { passive: true }));
  ['pointerleave'].forEach(ev => gal.addEventListener(ev, () => { pause = false; }));
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }, { threshold: .4 }).observe(gal);
  if (!calme) setInterval(() => {
    if (pause || !visible || document.hidden) return;
    const fin = gal.scrollLeft + gal.clientWidth >= gal.scrollWidth - 10;
    gal.scrollTo({ left: fin ? 0 : gal.scrollLeft + figs[0].getBoundingClientRect().width + 16, behavior: 'smooth' });
  }, 3800);
}

// ---------- ondulation au toucher ----------
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn'); if (!b || calme) return;
  const r = b.getBoundingClientRect(), t = Math.max(r.width, r.height);
  const o = document.createElement('span'); o.className = 'onde-clic';
  o.style.cssText = `width:${t}px;height:${t}px;left:${e.clientX - r.left - t / 2}px;top:${e.clientY - r.top - t / 2}px`;
  b.appendChild(o); setTimeout(() => o.remove(), 650);
});

// ---------- réservation ----------
const decaler = el => el && new MutationObserver(() => [...el.children].forEach((c, i) => c.style.setProperty('--i', i))).observe(el, { childList: true });
decaler($('#heures')); decaler($('#jours'));
$$('#parcours .etape').forEach(et => new MutationObserver(m => {
  if (m.some(x => x.oldValue && x.oldValue.includes('inactive')) && !et.classList.contains('inactive')) { et.classList.remove('allume'); void et.offsetWidth; et.classList.add('allume'); }
}).observe(et, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }));
const tot = $('#totaux');
if (tot) new MutationObserver(() => { tot.classList.remove('flash'); void tot.offsetWidth; tot.classList.add('flash'); }).observe(tot, { childList: true });
const grille = $('#dispo-grille');
[['#d-avant', '-30px'], ['#d-apres', '30px']].forEach(([s, sens]) => { const b = $(s); if (b) b.addEventListener('click', () => { grille.style.setProperty('--sens', sens); grille.classList.remove('change'); void grille.offsetWidth; grille.classList.add('change'); }); });

// confettis triangles à la confirmation
function confettis() {
  if (calme) return;
  const couleurs = ['#7C56DA', '#A23BFF', '#2F5BFF', '#B79CFF', '#3DDC97', '#FFC53D'];
  for (let i = 0; i < 70; i++) {
    const c = document.createElement('i'); c.className = 'confetti';
    c.style.cssText = `left:${Math.random() * 100}vw;background:${couleurs[i % couleurs.length]};--x:${(Math.random() - .5) * 220}px;--rot:${(Math.random() - .5) * 1440}deg;--d:${2 + Math.random() * 1.8}s;animation-delay:${Math.random() * .5}s;transform:scale(${.6 + Math.random() * .9})`;
    document.body.appendChild(c); setTimeout(() => c.remove(), 4500);
  }
}
const fin = $('#fin');
if (fin) new MutationObserver(() => { if (!fin.classList.contains('cache')) confettis(); }).observe(fin, { attributes: true, attributeFilter: ['class'] });
$$('#cadeau-ok, #devis-ok').forEach(el => new MutationObserver(() => { if (!el.classList.contains('cache')) confettis(); }).observe(el, { attributes: true, attributeFilter: ['class'] }));
