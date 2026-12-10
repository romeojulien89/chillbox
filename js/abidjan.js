// Silhouettes d'Abidjan et de la Côte d'Ivoire, dessinées à la main en SVG.
// Chaque monument a sa base en (0,0) et monte vers le haut (y négatif).
// Classes : "monu" (masse), "monu-clair" (détails), "fen" (fenêtres allumées), "trait" (câbles, lignes).

let graine = 11;
const hasard = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };
const r = n => n.toFixed(0);

// fenêtres en grille, allumées au hasard
function fenetres(x0, x1, y0, y1, pasX = 14, pasY = 18, densite = .35) {
  let s = '';
  for (let y = y0; y < y1; y += pasY) for (let x = x0; x < x1; x += pasX)
    if (hasard() < densite) s += `<rect class="fen" x="${r(x)}" y="${r(y)}" width="6" height="8" fill="${hasard() > .25 ? '#FFD98A' : '#B79CFF'}" opacity="${(.45 + hasard() * .45).toFixed(2)}"/>`;
  return s;
}

// La Pyramide (Plateau) : pyramide à gradins, sommet tronqué
export function pyramide(x, k = 1) {
  const n = 8, w = 300, h = 290, pas = h / n, retrait = 15;
  let s = '';
  for (let i = 0; i < n; i++) {
    const lw = w - i * 2 * retrait, y = -(i + 1) * pas;
    s += `<rect class="monu" x="${r(-lw / 2)}" y="${r(y)}" width="${r(lw)}" height="${r(pas + 1)}" fill="#1E1645"/>`;
    s += `<rect class="monu-clair" x="${r(-lw / 2)}" y="${r(y)}" width="${r(lw)}" height="3" fill="#3A2C7A"/>`;
    s += fenetres(-lw / 2 + 8, lw / 2 - 8, y + 8, y + pas - 6, 16, 14, .3);
  }
  s += `<rect class="monu" x="-46" y="${r(-h - 22)}" width="92" height="24" fill="#1E1645"/><rect class="monu" x="-2" y="${r(-h - 70)}" width="4" height="50" fill="#1E1645"/>`;
  return `<g class="monument" transform="translate(${x},0) scale(${k})">${s}</g>`;
}

// Tour de la BCEAO : la plus haute, fine, légèrement effilée, couronne et flèche
export function bceao(x, k = 1) {
  const h = 560;
  let s = `<polygon class="monu" points="-38,0 38,0 30,${-h} -30,${-h}" fill="#1B1340"/>`;
  for (let i = -24; i <= 24; i += 8) s += `<line class="trait" x1="${i}" y1="0" x2="${i * .8}" y2="${-h}" stroke="#2E2363" stroke-width="1.5"/>`;
  s += fenetres(-28, 26, -h + 20, -10, 10, 16, .28);
  s += `<polygon class="monu" points="-34,${-h} 34,${-h} 22,${-h - 40} -22,${-h - 40}" fill="#1B1340"/>`;
  s += `<rect class="monu" x="-2" y="${-h - 120}" width="4" height="82" fill="#1B1340"/><circle class="clignote" cx="0" cy="${-h - 122}" r="3.5" fill="#FF4D6D"/>`;
  return `<g class="monument" transform="translate(${x},0) scale(${k})">${s}</g>`;
}

// Cathédrale Saint-Paul : grande tour inclinée tenue par des haubans au-dessus de la nef
export function cathedrale(x, k = 1) {
  let s = `<path class="monu" d="M-30 0 L250 0 L250 -46 Q110 -74 -30 -52 Z" fill="#1E1645"/>`;
  s += `<path class="monu" d="M-18 0 L22 0 L-58 -330 L-70 -326 Z" fill="#1E1645"/>`;
  s += `<path class="monu" d="M-66 -330 h-6 v-28 h-12 v-6 h12 v-12 h6 v12 h12 v6 h-12 z" fill="#1E1645"/>`;
  for (const [ax, ay] of [[-48, -280], [-40, -240], [-30, -200], [-22, -160]]) for (const bx of [60, 110, 160, 210])
    s += `<line class="trait" x1="${ax}" y1="${ay}" x2="${bx}" y2="${r(-46 - (250 - bx) * .05)}" stroke="#3A2C7A" stroke-width="1.6" opacity=".9"/>`;
  s += fenetres(0, 240, -40, -8, 18, 12, .35);
  return `<g class="monument" transform="translate(${x},0) scale(${k})">${s}</g>`;
}

// Basilique Notre-Dame de la Paix (Yamoussoukro) : dôme, lanterne, croix, colonnades en arc
export function basilique(x, k = 1) {
  let s = '';
  // colonnades
  for (let i = -300; i <= 300; i += 12) {
    if (Math.abs(i) < 120) continue;
    const hcol = 46 - Math.abs(i) * .03;
    s += `<rect class="monu" x="${i}" y="${r(-hcol)}" width="6" height="${r(hcol)}" fill="#241A52"/>`;
  }
  s += `<rect class="monu" x="-300" y="-58" width="180" height="10" fill="#241A52"/><rect class="monu" x="120" y="-58" width="186" height="10" fill="#241A52"/>`;
  // corps, tambour, dôme, lanterne
  s += `<rect class="monu" x="-120" y="-100" width="240" height="100" fill="#241A52"/>
    <polygon class="monu" points="-130,-100 130,-100 100,-120 -100,-120" fill="#241A52"/>
    <rect class="monu" x="-86" y="-170" width="172" height="52" fill="#241A52"/>`;
  for (let i = -78; i <= 72; i += 14) s += `<rect class="monu-clair" x="${i}" y="-162" width="5" height="36" fill="#3A2C7A"/>`;
  s += `<path class="monu" d="M-90 -170 A90 112 0 0 1 90 -170 Z" fill="#241A52"/>
    <path class="monu-clair" d="M-60 -200 A60 80 0 0 1 0 -276" stroke="#3A2C7A" stroke-width="3" fill="none"/>
    <rect class="monu" x="-14" y="-312" width="28" height="34" fill="#241A52"/><path class="monu" d="M-16 -312 A16 16 0 0 1 16 -312 Z" fill="#241A52"/>
    <path class="monu" d="M-2 -350 h4 v10 h9 v4 h-9 v14 h-4 v-14 h-9 v-4 h9 z" fill="#241A52"/>`;
  return `<g class="monument loin" transform="translate(${x},0) scale(${k})">${s}</g>`;
}

// Hôtel Ivoire (Cocody) : grande barre au sommet arrondi, balcons
export function hotelIvoire(x, k = 1) {
  const h = 400;
  let s = `<path class="monu" d="M-55 0 V${-h + 30} Q-55 ${-h} -25 ${-h} H25 Q55 ${-h} 55 ${-h + 30} V0 Z" fill="#1E1645"/>`;
  for (let y = -h + 40; y < -10; y += 16) s += `<rect class="monu-clair" x="-55" y="${y}" width="110" height="2.5" fill="#3A2C7A"/>`;
  s += fenetres(-48, 46, -h + 44, -14, 10, 16, .3);
  s += `<rect class="monu" x="-110" y="-70" width="70" height="70" fill="#1E1645"/>`;
  return `<g class="monument" transform="translate(${x},0) scale(${k})">${s}</g>`;
}

// Tour de bureaux du Plateau (type CCIA / Tour F) : grille verticale
export function tour(x, h = 420, w = 84, k = 1) {
  let s = `<rect class="monu" x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="#1B1340"/>`;
  for (let i = -w / 2 + 10; i < w / 2; i += 12) s += `<rect class="monu-clair" x="${i}" y="${-h + 6}" width="2" height="${h - 6}" fill="#2E2363"/>`;
  s += fenetres(-w / 2 + 6, w / 2 - 8, -h + 12, -10, 12, 18, .3);
  s += `<rect class="monu" x="${-w / 2 - 6}" y="${-h - 10}" width="${w + 12}" height="12" fill="#1B1340"/>`;
  return `<g class="monument" transform="translate(${x},0) scale(${k})">${s}</g>`;
}

// Drapeau ivoirien sur son mât
export function drapeau(x, h = 160) {
  return `<g transform="translate(${x},0)"><rect class="monu" x="-2" y="${-h}" width="4" height="${h}" fill="#1B1340"/>
    <g class="drapeau"><rect x="2" y="${-h}" width="22" height="40" fill="#F77F00"/><rect x="24" y="${-h}" width="22" height="40" fill="#FFFFFF"/><rect x="46" y="${-h}" width="22" height="40" fill="#009E60"/></g></g>`;
}

// Immeubles ordinaires pour remplir l'horizon
export function immeubles(x0, x1, hMin = 70, hMax = 240) {
  let s = '';
  for (let x = x0; x < x1;) {
    const w = 50 + hasard() * 90, h = hMin + hasard() * (hMax - hMin);
    s += `<rect class="${hasard() > .5 ? 'imm1' : 'imm2'}" x="${r(x)}" y="${r(-h)}" width="${r(w)}" height="${r(h + 2)}" fill="${hasard() > .5 ? '#140E2E' : '#18113A'}"/>`;
    s += fenetres(x + 8, x + w - 10, -h + 12, -10, 16, 20, .22);
    x += w + hasard() * 14;
  }
  return s;
}

// Horizon complet (base en y=0) : Abidjan d'un bout à l'autre
export function horizon(decalage = 0) {
  graine = 11;
  return immeubles(-600 + decalage, 3600 + decalage)
    + cathedrale(420 + decalage)
    + pyramide(800 + decalage)
    + tour(1000 + decalage, 430, 80)
    + bceao(1130 + decalage)
    + tour(1265 + decalage, 360, 96)
    + hotelIvoire(1460 + decalage)
    + drapeau(1580 + decalage)
    + basilique(1850 + decalage, .7)
    + tour(2200 + decalage, 380, 80)
    + pyramide(2500 + decalage, .8);
}
