// Les personnages du site (dessinés en SVG) : le héros de l'intro et ses deux amis.
// Utilisé par l'intro (histoire.js) et par le compagnon qui suit la visite (compagnon.js).

const lerp = (a, b, t) => a + (b - a) * t;

export const HEROS = { peau: '#6E4227', haut: '#5B32B5', haut2: '#432388', motif: '#B79CFF', bas: '#1F2A44', bas2: '#18203A', chaussure: '#F2F2F2', chaussure2: '#D8D8D8', cheveux: '#111',
  coiffure: '<path d="M-15 -238 a19 19 0 0 1 37 -4 q-6 -6 -18 -6 q-10 0 -19 10 z" fill="#111"/><circle cx="-12" cy="-236" r="9" fill="#111"/>', telephone: true };
export const AMIE = { peau: '#8A5532', haut: '#E8E1F5', haut2: '#C9C0DB', bas: '#2B1B4D', bas2: '#22163D', chaussure: '#A23BFF', chaussure2: '#7C2BC9', cheveux: '#1a0f0a', tresses: true,
  coiffure: '<path d="M-16 -236 a19 19 0 0 1 38 -2 q-10 -10 -24 -6 q-8 3 -14 8 z" fill="#1a0f0a"/>' };
export const AMI = { peau: '#4E2F1C', haut: '#1DC8FF', haut2: '#159ACB', bas: '#3A3A3A', bas2: '#2C2C2C', chaussure: '#111', chaussure2: '#222', cheveux: '#111',
  coiffure: '<rect x="-16" y="-252" width="36" height="12" rx="6" fill="#0B0A12"/><rect x="10" y="-246" width="16" height="5" rx="2" fill="#0B0A12"/>' };

// objets que le personnage peut tenir (dessinés debout, la main est en 0,0)
export const OBJETS = {
  micro: '<rect x="-3.5" y="-30" width="7" height="34" rx="3" fill="#1d1d22"/><circle cx="0" cy="-34" r="9" fill="#C9C9D2"/><path d="M-7 -38 h14 M-8 -33 h16 M-7 -28 h14" stroke="#8a8a94" stroke-width="1.2"/><rect x="-4" y="-22" width="8" height="3" fill="#A23BFF"/>',
  manette: '<rect x="-24" y="-14" width="48" height="24" rx="12" fill="#1b1b22"/><rect x="-14" y="-5" width="10" height="3" rx="1" fill="#B79CFF"/><rect x="-10.5" y="-8.5" width="3" height="10" rx="1" fill="#B79CFF"/><circle cx="11" cy="-5" r="2.6" fill="#2F5BFF"/><circle cx="16" cy="0" r="2.6" fill="#FF4D6D"/><circle cx="6" cy="0" r="2.6" fill="#25C26E"/><circle cx="11" cy="5" r="2.6" fill="#FFD23F"/>',
  popcorn: '<circle cx="-9" cy="-34" r="7" fill="#FFF3C4"/><circle cx="1" cy="-38" r="8" fill="#FFF8DC"/><circle cx="10" cy="-33" r="7" fill="#FFF3C4"/><path d="M-15 -30 h30 l-4 34 h-22 z" fill="#fff"/><path d="M-8 -30 l2 34 M0 -30 v34 M8 -30 l-2 34" stroke="#E2364F" stroke-width="4"/>',
  telephone: '<rect x="-8" y="-26" width="16" height="28" rx="3" fill="#111"/><rect x="-6" y="-23" width="12" height="21" rx="2" fill="#A23BFF"/><rect x="-4" y="-19" width="8" height="2" rx="1" fill="#fff" opacity=".8"/><rect x="-4" y="-14" width="6" height="2" rx="1" fill="#fff" opacity=".6"/>',
  photo: '<rect x="-17" y="-16" width="34" height="22" rx="4" fill="#1b1b22"/><rect x="-10" y="-21" width="10" height="6" rx="2" fill="#1b1b22"/><circle cx="2" cy="-5" r="8" fill="#2a2a33" stroke="#B79CFF" stroke-width="2.5"/><circle cx="12" cy="-12" r="2" fill="#FFD23F"/>',
  cadeau: '<rect x="-18" y="-30" width="36" height="32" rx="3" fill="#7C56DA"/><rect x="-21" y="-36" width="42" height="9" rx="2" fill="#A23BFF"/><rect x="-3" y="-36" width="6" height="38" fill="#F5F3F9"/><path d="M0 -36 q-14 -14 -16 -4 q2 6 16 4 q14 2 16 -4 q-2 -10 -16 4" fill="none" stroke="#F5F3F9" stroke-width="3"/>',
  mallette: '<rect x="-20" y="-24" width="40" height="28" rx="4" fill="#2B1B4D"/><path d="M-7 -24 v-5 a3 3 0 0 1 3 -3 h8 a3 3 0 0 1 3 3 v5" fill="none" stroke="#2B1B4D" stroke-width="3"/><rect x="-20" y="-14" width="40" height="3" fill="#A23BFF"/>',
  etoile: '<path d="M0 -40 l6 13 l14 1 l-11 9 l4 14 l-13 -8 l-13 8 l4 -14 l-11 -9 l14 -1 z" fill="#FFD23F" stroke="#E0A800" stroke-width="1.5"/>',
};

export function personne(id, c) {
  return `<g id="${id}">
    <ellipse class="ombre" cx="0" cy="2" rx="34" ry="7" fill="#000" opacity=".45"/>
    <g class="corps">
      <g transform="translate(0,-195)"><g class="brasA"><rect x="-6" y="0" width="12" height="78" rx="6" fill="${c.haut2}"/><circle cx="0" cy="82" r="7" fill="${c.peau}"/></g></g>
      <g transform="translate(0,-118)"><g class="jambeA"><rect x="-8" y="0" width="16" height="60" rx="7" fill="${c.bas2}"/>
        <g class="molletA" transform="translate(0,56)"><rect x="-7" y="0" width="14" height="56" rx="6" fill="${c.bas2}"/><path d="M-9 50 h22 a6 6 0 0 1 0 12 h-22 z" fill="${c.chaussure2}"/></g></g></g>
      ${c.tresses ? `<path d="M-14 -238 q-14 30 -6 70 q6 4 10 0 q-4 -40 8 -62 z" fill="${c.cheveux}"/>` : ''}
      <rect x="-22" y="-206" width="44" height="94" rx="15" fill="${c.haut}"/>
      ${c.motif ? `<path d="M-10 -180 l10 8 l10 -8 v14 h-20 z" fill="${c.motif}" opacity=".9"/>` : ''}
      <rect x="-6" y="-214" width="12" height="12" rx="4" fill="${c.peau}"/>
      <g class="tete"><circle cx="3" cy="-230" r="18" fill="${c.peau}"/>
      ${c.coiffure}
      <circle class="oeil" cx="13" cy="-233" r="2" fill="#120B08"/>
      <path class="bouche" d="M12 -222 q4 3 8 0" stroke="#120B08" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0"/></g>
      <g transform="translate(0,-118)"><g class="jambeB"><rect x="-8" y="0" width="16" height="60" rx="7" fill="${c.bas}"/>
        <g class="molletB" transform="translate(0,56)"><rect x="-7" y="0" width="14" height="56" rx="6" fill="${c.bas}"/><path d="M-9 50 h22 a6 6 0 0 1 0 12 h-22 z" fill="${c.chaussure}"/></g></g></g>
      <g transform="translate(0,-195)"><g class="brasB"><rect x="-6" y="0" width="12" height="78" rx="6" fill="${c.haut}"/><circle cx="0" cy="82" r="7" fill="${c.peau}"/>
        ${c.telephone ? `<g class="tel" opacity="0"><rect x="-6" y="82" width="12" height="20" rx="3" fill="#111"/><rect class="ecran" x="-4.5" y="84" width="9" height="16" rx="2" fill="#A23BFF"/></g>` : ''}
        <g class="objet"></g></g></g>
    </g></g>`;
}

export const membres = g => ({ corps: g.querySelector('.corps'), jA: g.querySelector('.jambeA'), jB: g.querySelector('.jambeB'), mA: g.querySelector('.molletA'), mB: g.querySelector('.molletB'),
  bA: g.querySelector('.brasA'), bB: g.querySelector('.brasB'), tel: g.querySelector('.tel'), ombre: g.querySelector('.ombre'), objet: g.querySelector('.objet'),
  tete: g.querySelector('.tete'), bouche: g.querySelector('.bouche') });

// pose : phase de marche (0 = immobile), téléphone, coucou, ou angle de bras imposé (bras / brasA, en degrés)
export function poser(m, { phase = 0, marche = 0, tel = 0, coucou = 0, t = 0, bras = null, brasA = null, saut = 0, tete = 0 }) {
  const a = Math.sin(phase) * 26 * marche, genou = k => Math.max(0, k) * 38 * marche;
  m.jA.setAttribute('transform', `rotate(${a})`); m.jB.setAttribute('transform', `rotate(${-a})`);
  m.mA.setAttribute('transform', `translate(0,56) rotate(${genou(-Math.sin(phase))})`); m.mB.setAttribute('transform', `translate(0,56) rotate(${genou(Math.sin(phase))})`);
  m.bA.setAttribute('transform', `rotate(${brasA ?? -a * .8})`);
  const angle = bras ?? (coucou ? -150 + Math.sin(t * 9) * 22 * coucou : lerp(a * .8, -62, tel));
  m.bB.setAttribute('transform', `rotate(${angle})`);
  if (m.objet) m.objet.setAttribute('transform', `translate(0,82) rotate(${-angle})`);
  m.corps.setAttribute('transform', `translate(0,${-Math.abs(Math.sin(phase)) * 5 * marche - saut})`);
  if (m.tete) m.tete.setAttribute('transform', `rotate(${tete} 3 -214)`);
  if (m.tel) m.tel.setAttribute('opacity', tel.toFixed(2));
}
