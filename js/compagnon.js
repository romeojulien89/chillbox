// Le compagnon : le héros de l'intro sort de la box et accompagne la visite du site.
// Il marche quand on défile, change d'objet et de geste selon la section, et retrouve ses amis à la fin.
import { personne, poser, membres, HEROS, AMIE, AMI, OBJETS } from './perso.js';

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;

// une scène par section : texte de la bulle, objet tenu, geste
const SCENES = {
  accueil: { txt: 'Me revoilà ! Je vous fais visiter ?', geste: 'coucou' },
  box: { txt: 'Voici la box. Clim, son, lumières : tout se règle de l\'intérieur.', geste: 'montre' },
  experiences: { txt: 'Karaoké, jeu ou cinéma ? Moi, je fais les trois.', geste: 'trois' },
  galerie: { txt: 'Souriez, c\'est pour la galerie !', objet: 'photo', geste: 'photo' },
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

addEventListener('scroll', auDefilement, { passive: true });
addEventListener('resize', auDefilement, { passive: true });
auDefilement();
requestAnimationFrame(dessiner);
