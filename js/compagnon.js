// Le compagnon : le héros de l'intro sort de la box et accompagne la visite du site.
// Il marche quand on défile, change d'objet et de geste selon la section, et retrouve ses amis à la fin.
import { personne, poser, membres, HEROS, AMIE, AMI, OBJETS } from './perso.js';

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;

// une scène par section : texte de la bulle, objet tenu, geste
const SCENES = {
  accueil: { txt: 'Me revoilà ! Je vous fais visiter ?', geste: 'coucou' },
  box: { txt: 'Voici la box. Clim, son, lumières : tout se règle de l\'intérieur.', geste: 'montre' },
  experiences: { txt: 'Karaoké, jeu ou cinéma ? Avec la bande, on fait les trois.', geste: 'trois', amis: true },
  galerie: { txt: 'Souriez les amis, c\'est pour la galerie !', objet: 'photo', geste: 'photo', amis: true },
  formules: { txt: '2 h ou 3 h ? Partagé entre potes, ça passe tout seul.', geste: 'reflechit' },
  reserver: { txt: 'Choisissez votre créneau, je préviens les potes.', geste: 'tel' },
  fete: { txt: 'C\'est réservé ! On se retrouve dans la box 🎉', geste: 'danse', amis: true },
  cadeaux: { txt: 'Un anniversaire qui arrive ? Offrez une soirée.', objet: 'cadeau', geste: 'tend' },
  entreprises: { txt: 'Toute l\'équipe dans la box ? Ça se prépare.', objet: 'mallette', geste: 'porte' },
  avis: { txt: 'Après votre soirée, laissez-nous une étoile !', objet: 'etoile', geste: 'leve' },
  pied: { txt: 'À très vite dans la box !', geste: 'coucou', amis: true },
};
const TROIS = [['micro', 'Karaoké'], ['manette', 'Jeu'], ['popcorn', 'Cinéma']];

const zone = document.createElement('div');
zone.className = 'compagnon cache-c';
zone.innerHTML = `
  <div class="c-bulle" aria-live="polite"></div>
  <button class="c-perso" type="button" aria-label="Votre guide : cliquez pour qu'il parle">
    <svg viewBox="-60 -300 250 312" aria-hidden="true">
      <g class="c-amis" opacity="0">
        <g transform="translate(150,0) scale(-.92,.92)">${personne('c-amie', AMIE)}</g>
        <g transform="translate(95,0) scale(-.95,.95)">${personne('c-ami', AMI)}</g>
      </g>
      <g class="c-sens">${personne('c-heros', HEROS)}</g>
      <g class="c-flash" opacity="0"><circle cx="40" cy="-200" r="34" fill="#fff"/></g>
    </svg>
  </button>`;
document.body.appendChild(zone);

const $ = s => zone.querySelector(s);
const bulle = $('.c-bulle'), sens = $('.c-sens'), amis = $('.c-amis'), flash = $('.c-flash');
const H = membres(zone.querySelector('#c-heros')), A1 = membres(zone.querySelector('#c-amie')), A2 = membres(zone.querySelector('#c-ami'));

const sections = () => [
  ['fete', document.getElementById('fin')],
  ['accueil', document.getElementById('accueil')],
  ...['box', 'experiences', 'galerie', 'formules', 'reserver', 'cadeaux', 'entreprises', 'avis'].map(id => [id, document.getElementById(id)]),
  ['pied', document.querySelector('.pied-site')],
].filter(([, el]) => el);
let liste = sections();

let scene = null, objetCourant = '', minuteBulle = 0, phase = 0, marche = 0, dernierY = scrollY, versLeBas = true, visible = false, entree = 0;

function dire(txt) {
  const attente = 900 - (performance.now() - entree);
  if (attente > 0) { clearTimeout(minuteBulle); minuteBulle = setTimeout(() => dire(txt), attente); return; }
  bulle.textContent = txt;
  bulle.classList.add('vue');
  clearTimeout(minuteBulle);
  minuteBulle = setTimeout(() => bulle.classList.remove('vue'), 5200);
}
function tenir(nom) {
  if (nom === objetCourant) return;
  objetCourant = nom;
  H.objet.innerHTML = nom ? OBJETS[nom] : '';
}

// quelle section est au milieu de l'écran ?
function sectionActive() {
  // tout en bas de page : le pied
  const pied = document.querySelector('.pied-site');
  if (pied && pied.getBoundingClientRect().top < innerHeight * .8) return 'pied';
  const ligne = innerHeight * .55;
  for (const [nom, el] of liste) {
    if (el.classList.contains('cache')) continue;
    const r = el.getBoundingClientRect();
    if (r.top <= ligne && r.bottom >= ligne) return nom;
  }
  return scene;
}

function majVisibilite() {
  const intro = document.getElementById('histoire');
  const ouvert = !intro || getComputedStyle(intro).display === 'none' || intro.getBoundingClientRect().bottom < innerHeight * .5;
  if (ouvert !== visible) {
    visible = ouvert;
    zone.classList.toggle('cache-c', !visible);
    if (visible) { entree = performance.now(); scene = null; }
  }
}

function auDefilement() {
  const dy = scrollY - dernierY; dernierY = scrollY;
  if (Math.abs(dy) > 0) { versLeBas = dy > 0; phase += Math.min(Math.abs(dy), 60) / 22; marche = Math.min(1, marche + Math.abs(dy) / 40); }
  majVisibilite();
  if (!visible) return;
  const s = sectionActive();
  if (s && s !== scene) {
    scene = s;
    zone.dataset.scene = s;
    const sc = SCENES[s];
    tenir(sc.objet || '');
    dire(sc.txt);
  }
}

function dessiner(now) {
  const t = now / 1000;
  marche *= .9; if (marche < .02) marche = 0;
  const sc = SCENES[scene] || SCENES.accueil;
  const vie = calme ? 0 : 1;
  // les premières secondes : il sort de la box en marchant
  const sortie = Math.min(1, (now - entree) / 900);
  const m = Math.max(marche, sortie < 1 ? 1 : 0) * vie;
  const ph = sortie < 1 ? t * 9 : phase;
  let pose = { phase: ph, marche: m, t };
  let saut = 0;
  switch (sc.geste) {
    case 'coucou': pose.coucou = 1; break;
    case 'montre': pose.bras = -95 + Math.sin(t * 2) * 4 * vie; pose.tete = -4; break;
    case 'trois': {
      const [obj] = TROIS[Math.floor(t / 2) % 3];
      tenir(obj);
      pose.bras = obj === 'micro' ? -150 : obj === 'manette' ? -55 : -70;
      if (obj === 'manette') pose.brasA = -50 + Math.sin(t * 12) * 3 * vie;
      if (obj === 'micro') saut = Math.abs(Math.sin(t * 5)) * 4 * vie;
      break;
    }
    case 'photo': {
      pose.bras = -105; pose.brasA = -80;
      const f = (t % 3) / 3;
      flash.setAttribute('opacity', vie && f > .9 ? ((1 - f) * 10 * .8).toFixed(2) : 0);
      break;
    }
    case 'reflechit': pose.bras = -172 + Math.sin(t * 6) * 6 * vie; pose.tete = 8 + Math.sin(t * 1.5) * 4 * vie; break;
    case 'tel': pose.tel = 1; pose.tete = 10; break;
    case 'tend': pose.bras = -80 + Math.sin(t * 2.5) * 5 * vie; break;
    case 'porte': pose.bras = 6; break;
    case 'leve': pose.bras = -165 + Math.sin(t * 4) * 8 * vie; saut = Math.abs(Math.sin(t * 2)) * 3 * vie; break;
    case 'danse': pose.coucou = 1; pose.brasA = 150 - Math.sin(t * 9) * 20; saut = Math.abs(Math.sin(t * 6)) * 14 * vie; break;
  }
  if (sc.geste !== 'photo') flash.setAttribute('opacity', 0);
  pose.saut = saut;
  if (sc.geste === 'tel') tenir('');
  poser(H, pose);
  H.bouche.setAttribute('opacity', ['coucou', 'danse', 'leve', 'trois'].includes(sc.geste) ? 1 : 0);
  // le sens de marche suit le défilement (vers le bas = vers la droite)
  sens.setAttribute('transform', `scale(${versLeBas || !marche ? 1 : -1},1)`);
  // les amis le rejoignent à la réservation et à la fin
  const avecAmis = !!sc.amis;
  const o = Number(amis.getAttribute('opacity'));
  amis.setAttribute('opacity', lerp(o, avecAmis ? 1 : 0, .1).toFixed(3));
  if (o > .01) {
    const fete = sc.geste === 'danse' ? 1 : 0;
    poser(A1, { coucou: 1, t: t + .4, saut: fete * Math.abs(Math.sin(t * 6 + 1)) * 12 * vie });
    poser(A2, { coucou: .8, t: t + 1.1, saut: fete * Math.abs(Math.sin(t * 6 + 2)) * 12 * vie });
  }
  requestAnimationFrame(dessiner);
}

$('.c-perso').addEventListener('click', () => {
  const sc = SCENES[scene];
  if (!sc) return;
  if (sc.geste === 'trois') { const [, nom] = TROIS[Math.floor(performance.now() / 2000) % 3]; dire(`Là, c'est ${nom.toLowerCase() === 'jeu' ? 'le jeu' : nom === 'Cinéma' ? 'le cinéma' : 'le karaoké'}. Ça vous tente ?`); }
  else dire(sc.txt);
});
// sur téléphone, il se pousse quand on remplit un formulaire
addEventListener('focusin', e => { if (innerWidth < 760 && e.target.matches('input, textarea, select')) zone.classList.add('pousse'); });
addEventListener('focusout', () => zone.classList.remove('pousse'));
// la confirmation de réservation apparaît sans défilement : on la surveille
const fin = document.getElementById('fin');
if (fin) new MutationObserver(() => { liste = sections(); scene = null; auDefilement(); }).observe(fin, { attributes: true, attributeFilter: ['class'] });

// ---------- la rue d'Abidjan vit derrière lui : taxis orange, gbaka, vendeuse ----------
const VEHICULES = {
  taxi: { l: 150, d: 6500, svg: `<svg viewBox="0 0 150 62"><ellipse cx="75" cy="58" rx="66" ry="4" fill="#000" opacity=".25"/>
    <path d="M8 44 V32 Q8 26 16 25 L40 22 L56 8 Q60 5 66 5 H104 Q110 5 114 10 L126 24 L138 27 Q144 29 144 36 V44 Z" fill="#F7941D"/>
    <path d="M60 11 Q62 9 66 9 H82 V24 H47 Z" fill="#20283F"/><path d="M86 9 H103 Q107 9 110 13 L119 24 H86 Z" fill="#20283F"/>
    <rect x="70" y="0" width="22" height="7" rx="2" fill="#FFE27A"/><text x="81" y="6" font-size="5.5" font-weight="800" text-anchor="middle" fill="#222">TAXI</text>
    <rect x="8" y="35" width="136" height="3" fill="#D8771A"/><rect x="138" y="30" width="7" height="5" rx="2" fill="#FFF6C8"/><rect x="7" y="31" width="5" height="5" rx="1" fill="#E2364F"/>
    <circle cx="36" cy="46" r="10" fill="#15151A"/><circle cx="36" cy="46" r="4" fill="#9A9AA2"/><circle cx="116" cy="46" r="10" fill="#15151A"/><circle cx="116" cy="46" r="4" fill="#9A9AA2"/></svg>` },
  gbaka: { l: 200, d: 8500, svg: `<svg viewBox="0 0 200 80"><ellipse cx="100" cy="76" rx="90" ry="4" fill="#000" opacity=".25"/>
    <rect x="30" y="2" width="120" height="10" rx="2" fill="#6B4E2E"/><rect x="40" y="0" width="30" height="8" rx="2" fill="#C94F2B"/><rect x="80" y="-2" width="24" height="10" rx="2" fill="#2F5BFF"/><rect x="112" y="1" width="28" height="7" rx="2" fill="#E8B04A"/>
    <path d="M6 62 V20 Q6 12 14 12 H166 Q176 12 182 22 L192 40 Q194 44 194 50 V62 Z" fill="#E9E4D6"/>
    <rect x="6" y="40" width="188" height="10" fill="#2E9E5B"/><rect x="6" y="50" width="188" height="4" fill="#F2C230"/>
    ${[16, 46, 76, 106, 136].map(x => `<rect x="${x}" y="18" width="24" height="18" rx="2" fill="#20283F"/>`).join('')}<path d="M164 18 H172 Q178 18 182 26 L188 36 H164 Z" fill="#20283F"/>
    <rect x="188" y="44" width="7" height="6" rx="2" fill="#FFF6C8"/><text x="90" y="48" font-size="7" font-weight="800" text-anchor="middle" fill="#fff">ADJAMÉ - YOP</text>
    <circle cx="40" cy="64" r="11" fill="#15151A"/><circle cx="40" cy="64" r="4.5" fill="#9A9AA2"/><circle cx="160" cy="64" r="11" fill="#15151A"/><circle cx="160" cy="64" r="4.5" fill="#9A9AA2"/></svg>` },
};
const VENDEUSE = { peau: '#5A3520', haut: '#F77F00', haut2: '#D66A00', motif: '#009E60', bas: '#7C2BC9', bas2: '#6420A8', chaussure: '#2B1B4D', chaussure2: '#22163D', cheveux: '#111',
  coiffure: '<path d="M-14 -244 q17 -10 34 0 q-2 -6 -17 -8 q-14 1 -17 8z" fill="#009E60"/><path d="M-34 -252 h74 l-9 -14 h-56 z" fill="#C8CDD6"/><circle cx="-12" cy="-268" r="9" fill="#FF9A1F"/><circle cx="4" cy="-270" r="9" fill="#FFB238"/><circle cx="20" cy="-268" r="9" fill="#FF9A1F"/><circle cx="-4" cy="-278" r="8" fill="#FFC14D"/><circle cx="12" cy="-279" r="8" fill="#FF9A1F"/>' };
let dernierType = '';
function passer() {
  if (calme || !visible || document.hidden || zone.classList.contains('pousse')) return;
  const types = ['taxi', 'gbaka', 'vendeuse', 'taxi'].filter(t => t !== dernierType);
  const type = types[Math.floor(Math.random() * types.length)]; dernierType = type;
  const versDroite = type !== 'vendeuse' || Math.random() > .5;
  const el = document.createElement('div');
  el.className = 'passant ' + type;
  let duree, largeur, poseur = null;
  if (type === 'vendeuse') {
    el.innerHTML = `<svg viewBox="-60 -300 120 312">${personne('c-vendeuse', VENDEUSE)}</svg>`;
    duree = 17000; largeur = 76;
    const m = membres(el.querySelector('#c-vendeuse'));
    poseur = t => poser(m, { phase: t * 7, marche: .8, brasA: -165, bras: -10 + Math.sin(t * 7) * 18, t });
  } else { el.innerHTML = VEHICULES[type].svg; duree = VEHICULES[type].d; largeur = VEHICULES[type].l; }
  document.body.appendChild(el);
  const w = innerWidth < 700 ? largeur * .7 : largeur;
  el.style.width = w + 'px';
  const de = versDroite ? -w - 20 : innerWidth + 20, a = versDroite ? innerWidth + 20 : -w - 20, sens = versDroite ? 1 : -1;
  const anim = el.animate([{ transform: `translateX(${de}px) scaleX(${sens})` }, { transform: `translateX(${a}px) scaleX(${sens})` }], { duration: duree, easing: 'linear' });
  if (poseur) { const boucle = now => { if (!el.isConnected) return; poseur(now / 1000); requestAnimationFrame(boucle); }; requestAnimationFrame(boucle); }
  anim.onfinish = () => el.remove();
}
setInterval(() => { if (Math.random() < .55) passer(); }, 7000);
setTimeout(passer, 2500);

addEventListener('scroll', auDefilement, { passive: true });
addEventListener('resize', auDefilement, { passive: true });
auDefilement();
requestAnimationFrame(dessiner);
