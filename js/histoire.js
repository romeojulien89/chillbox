// L'histoire au défilement : un personnage traverse Abidjan la nuit, retrouve ses amis
// devant la Chill Box, la porte s'ouvre et on entre dans la cabine.
const racine = document.getElementById('histoire');
if (racine && !matchMedia('(prefers-reduced-motion: reduce)').matches) demarrer();

function demarrer() {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 3200, H = 900, SOL = 780;
  const BOX = { x: 2300, y: 360, w: 412, h: 420 };
  const PORTE = { x: 2354, y: 483, w: 91, h: 256 };
  const CENTRE_PORTE = { x: PORTE.x + PORTE.w / 2, y: PORTE.y + PORTE.h / 2 };

  // ---------- outils ----------
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const doux = t => t * t * (3 - 2 * t);
  const entree = t => t * t * t;
  const sortie = t => 1 - Math.pow(1 - t, 3);
  const fondu = (p, a, b, m = .02) => Math.min(a <= 0 ? 1 : seg(p, a, a + m), 1 - seg(p, b - m, b));
  let graine = 7;
  const hasard = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };

  // ---------- personnages ----------
  function personne(id, c) {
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
        <circle cx="3" cy="-230" r="18" fill="${c.peau}"/>
        ${c.coiffure}
        <circle cx="13" cy="-233" r="2" fill="#120B08"/>
        <g transform="translate(0,-118)"><g class="jambeB"><rect x="-8" y="0" width="16" height="60" rx="7" fill="${c.bas}"/>
          <g class="molletB" transform="translate(0,56)"><rect x="-7" y="0" width="14" height="56" rx="6" fill="${c.bas}"/><path d="M-9 50 h22 a6 6 0 0 1 0 12 h-22 z" fill="${c.chaussure}"/></g></g></g>
        <g transform="translate(0,-195)"><g class="brasB"><rect x="-6" y="0" width="12" height="78" rx="6" fill="${c.haut}"/><circle cx="0" cy="82" r="7" fill="${c.peau}"/>
          ${c.telephone ? `<g class="tel" opacity="0"><rect x="-6" y="82" width="12" height="20" rx="3" fill="#111"/><rect class="ecran" x="-4.5" y="84" width="9" height="16" rx="2" fill="#A23BFF"/></g>` : ''}</g></g>
      </g></g>`;
  }
  const HEROS = { peau: '#6E4227', haut: '#5B32B5', haut2: '#432388', motif: '#B79CFF', bas: '#1F2A44', bas2: '#18203A', chaussure: '#F2F2F2', chaussure2: '#D8D8D8', cheveux: '#111',
    coiffure: '<path d="M-15 -238 a19 19 0 0 1 37 -4 q-6 -6 -18 -6 q-10 0 -19 10 z" fill="#111"/><circle cx="-12" cy="-236" r="9" fill="#111"/>', telephone: true };
  const AMIE = { peau: '#8A5532', haut: '#E8E1F5', haut2: '#C9C0DB', bas: '#2B1B4D', bas2: '#22163D', chaussure: '#A23BFF', chaussure2: '#7C2BC9', cheveux: '#1a0f0a', tresses: true,
    coiffure: '<path d="M-16 -236 a19 19 0 0 1 38 -2 q-10 -10 -24 -6 q-8 3 -14 8 z" fill="#1a0f0a"/>' };
  const AMI = { peau: '#4E2F1C', haut: '#1DC8FF', haut2: '#159ACB', bas: '#3A3A3A', bas2: '#2C2C2C', chaussure: '#111', chaussure2: '#222', cheveux: '#111',
    coiffure: '<rect x="-16" y="-252" width="36" height="12" rx="6" fill="#0B0A12"/><rect x="10" y="-246" width="16" height="5" rx="2" fill="#0B0A12"/>' };

  // ---------- décor ----------
  let ciel = '', loin = '', milieu = '', fenetres = '';
  for (let i = 0; i < 140; i++) ciel += `<circle class="etoile" cx="${(hasard() * 5200 - 400).toFixed(0)}" cy="${(hasard() * 420).toFixed(0)}" r="${(hasard() * 1.6 + .4).toFixed(1)}" fill="#fff" opacity="${(hasard() * .6 + .3).toFixed(2)}" style="--d:${(2 + hasard() * 4).toFixed(1)}s"/>`;
  for (let x = -400; x < 5200;) {
    const w = 60 + hasard() * 120, h = 120 + hasard() * 330, y = 720 - h;
    loin += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h + 80}" fill="${hasard() > .5 ? '#140E2E' : '#18113A'}"/>`;
    for (let fy = y + 14; fy < 700; fy += 22) for (let fx = x + 10; fx < x + w - 12; fx += 18)
      if (hasard() > .72) fenetres += `<rect x="${fx.toFixed(0)}" y="${fy.toFixed(0)}" width="8" height="10" fill="${hasard() > .3 ? '#FFD98A' : '#B79CFF'}" opacity="${(.35 + hasard() * .5).toFixed(2)}"/>`;
    if (h > 380 && hasard() > .4) loin += `<rect x="${(x + w / 2 - 1).toFixed(0)}" y="${(y - 40).toFixed(0)}" width="2" height="40" fill="#140E2E"/><circle class="clignote" cx="${(x + w / 2).toFixed(0)}" cy="${(y - 42).toFixed(0)}" r="3" fill="#FF4D6D"/>`;
    x += w + hasard() * 18;
  }
  const palmier = x => `<g transform="translate(${x},${SOL})"><path d="M0 0 q-10 -120 8 -250" stroke="#0E0A1E" stroke-width="12" fill="none" stroke-linecap="round"/>
    ${[-150, -110, -60, -20, 30].map(a => `<path d="M8 -250 q${Math.cos(a * Math.PI / 180) * 60} ${Math.sin(a * Math.PI / 180) * 30 - 20} ${Math.cos(a * Math.PI / 180) * 110} ${Math.sin(a * Math.PI / 180) * 60 + 30}" stroke="#0E0A1E" stroke-width="9" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
  const lampadaire = x => `<g transform="translate(${x},${SOL})"><polygon points="-70,0 70,0 14,-262 -14,-262" fill="url(#cone)" opacity=".55"/>
    <rect x="-3" y="-270" width="6" height="270" fill="#1B1533"/><rect x="-3" y="-272" width="34" height="6" rx="3" fill="#1B1533"/><ellipse cx="28" cy="-264" rx="12" ry="4" fill="#FFE7B0"/>
    <ellipse cx="0" cy="2" rx="70" ry="10" fill="#FFE7B0" opacity=".12"/></g>`;
  for (let x = 150; x < 2000; x += 380) milieu += lampadaire(x);
  [40, 520, 900, 1330, 1720].forEach(x => { milieu += palmier(x); });
  // centre commercial
  let vitres = '';
  for (let x = 1990; x < 3200; x += 70) for (let y = 230; y < 740; y += 85) vitres += `<rect x="${x}" y="${y}" width="62" height="78" fill="#241B4D" opacity="${(.5 + hasard() * .4).toFixed(2)}"/>`;
  const mall = `<g><rect x="1960" y="150" width="1300" height="${SOL - 150}" fill="#120D27"/>${vitres}
    <rect x="1960" y="150" width="1300" height="60" fill="#0B0820"/>
    <rect x="1960" y="210" width="1300" height="4" fill="#A23BFF" opacity=".6"/>
    <rect x="1960" y="${SOL - 6}" width="1300" height="6" fill="#2A2150"/></g>`;

  racine.querySelector('.scene').insertAdjacentHTML('afterbegin', `
  <svg class="monde" xmlns="${NS}" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="h-ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05040F"/><stop offset=".6" stop-color="#140B33"/><stop offset="1" stop-color="#2E1660"/></linearGradient>
      <linearGradient id="cone" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFE7B0" stop-opacity=".0"/><stop offset=".2" stop-color="#FFE7B0" stop-opacity=".25"/><stop offset="1" stop-color="#FFE7B0" stop-opacity=".05"/></linearGradient>
      <radialGradient id="h-halo"><stop offset="0" stop-color="#A23BFF" stop-opacity=".9"/><stop offset=".5" stop-color="#7C56DA" stop-opacity=".35"/><stop offset="1" stop-color="#7C56DA" stop-opacity="0"/></radialGradient>
      <radialGradient id="h-lune"><stop offset="0" stop-color="#FFF6E0"/><stop offset=".55" stop-color="#FFF6E0" stop-opacity=".25"/><stop offset="1" stop-color="#FFF6E0" stop-opacity="0"/></radialGradient>
      <linearGradient id="h-porte-lumiere" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".4" stop-color="#E9DDFF"/><stop offset="1" stop-color="#A23BFF"/></linearGradient>
      <linearGradient id="h-reflet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="h-masque-reflet"><rect x="${BOX.x}" y="${SOL}" width="${BOX.w}" height="140" fill="url(#h-reflet)"/></mask>
    </defs>
    <g id="h-camera">
      <rect x="-2000" y="-600" width="${W + 4000}" height="${H + 1200}" fill="url(#h-ciel)"/>
      <g id="h-ciel-l">${ciel}<circle cx="700" cy="170" r="120" fill="url(#h-lune)"/><circle cx="700" cy="170" r="42" fill="#FFF6E0"/></g>
      <g id="h-loin">${loin}${fenetres}</g>
      <rect x="-2000" y="${SOL - 40}" width="${W + 4000}" height="60" fill="#0D0920"/>
      <g id="h-milieu">${milieu}</g>
      ${mall}
      <rect x="-2000" y="${SOL}" width="${W + 4000}" height="400" fill="#0E0B1F"/>
      <rect x="-2000" y="${SOL + 60}" width="${W + 4000}" height="4" fill="#2A2150"/>
      ${Array.from({ length: 30 }, (_, i) => `<rect x="${-400 + i * 160}" y="${SOL + 100}" width="80" height="6" rx="3" fill="#3B3166" opacity=".6"/>`).join('')}
      <ellipse id="h-halo-sol" cx="${BOX.x + BOX.w / 2}" cy="${SOL}" rx="420" ry="60" fill="url(#h-halo)" opacity="0"/>
      <ellipse id="h-halo-box" cx="${BOX.x + BOX.w / 2}" cy="${BOX.y + BOX.h / 2}" rx="360" ry="300" fill="url(#h-halo)" opacity="0"/>
      <image href="img/box.png" x="${BOX.x}" y="${BOX.y}" width="${BOX.w}" height="${BOX.h}"/>
      <g mask="url(#h-masque-reflet)"><image href="img/box.png" x="${BOX.x}" y="${SOL}" width="${BOX.w}" height="${BOX.h}" transform="translate(0,${2 * SOL}) scale(1,-1) translate(0,${-SOL})" opacity=".5"/></g>
      <ellipse id="h-enseigne" cx="${BOX.x + 200}" cy="${BOX.y + 36}" rx="190" ry="34" fill="#C9A8FF" opacity="0" style="mix-blend-mode:screen"/>
      <rect id="h-logo-glow" x="${BOX.x + 170}" y="${BOX.y + 185}" width="100" height="95" rx="6" fill="none" stroke="#8FB0FF" stroke-width="4" opacity="0" style="filter:drop-shadow(0 0 8px #A23BFF)"/>
      <g id="h-porte-zone" opacity="0">
        <rect x="${PORTE.x}" y="${PORTE.y}" width="${PORTE.w}" height="${PORTE.h}" fill="url(#h-porte-lumiere)"/>
        <rect id="h-porte-rayon" x="${PORTE.x - 160}" y="${PORTE.y}" width="${PORTE.w + 320}" height="${PORTE.h + 60}" fill="url(#h-halo)" opacity="0"/>
        <g id="h-porte"><rect x="${PORTE.x}" y="${PORTE.y}" width="${PORTE.w}" height="${PORTE.h}" rx="3" fill="#141416" stroke="#2A2A2E" stroke-width="2"/>
          <circle cx="${PORTE.x + 45}" cy="${PORTE.y + 46}" r="19" fill="#26262A" stroke="#9A9AA2" stroke-width="4"/><rect x="${PORTE.x + 32}" y="${PORTE.y + 44}" width="26" height="3" fill="#A23BFF"/>
          <path d="M${PORTE.x + 76} ${PORTE.y + 112} a12 12 0 0 0 0 24" stroke="#9A9AA2" stroke-width="5" fill="none"/></g>
      </g>
      <g id="h-amie">${personne('h-amie-p', AMIE)}</g>
      <g id="h-ami">${personne('h-ami-p', AMI)}</g>
      <g id="h-heros">${personne('h-heros-p', HEROS)}</g>
    </g>
  </svg>`);

  const $ = s => racine.querySelector(s);
  const svg = $('svg.monde'), camera = $('#h-camera');
  const el = { loin: $('#h-loin'), milieu: $('#h-milieu'), cielL: $('#h-ciel-l'), haloSol: $('#h-halo-sol'), haloBox: $('#h-halo-box'), enseigne: $('#h-enseigne'), logoGlow: $('#h-logo-glow'),
    porteZone: $('#h-porte-zone'), porte: $('#h-porte'), rayon: $('#h-porte-rayon'), heros: $('#h-heros'), amie: $('#h-amie'), ami: $('#h-ami') };
  const membres = g => ({ corps: g.querySelector('.corps'), jA: g.querySelector('.jambeA'), jB: g.querySelector('.jambeB'), mA: g.querySelector('.molletA'), mB: g.querySelector('.molletB'),
    bA: g.querySelector('.brasA'), bB: g.querySelector('.brasB'), tel: g.querySelector('.tel'), ombre: g.querySelector('.ombre') });
  const P = { heros: membres(el.heros), amie: membres(el.amie), ami: membres(el.ami) };
  const legendes = [...racine.querySelectorAll('.h-legende')];
  const bulle = $('.bulle'), flash = $('.flash'), dedans = $('.dedans'), fin = $('.fin'), progres = $('.progres'), indice = $('.indice');
  const imgs = [...dedans.querySelectorAll('img')], ambiance = $('.ambiance'), mots = [...racine.querySelectorAll('.mot-exp')];

  // pose d'un personnage : phase de marche (0 = immobile), bras levé pour le téléphone, coucou
  function poser(m, { phase = 0, marche = 0, tel = 0, coucou = 0, t = 0 }) {
    const a = Math.sin(phase) * 26 * marche, genou = k => Math.max(0, k) * 38 * marche;
    m.jA.setAttribute('transform', `rotate(${a})`); m.jB.setAttribute('transform', `rotate(${-a})`);
    m.mA.setAttribute('transform', `translate(0,56) rotate(${genou(-Math.sin(phase))})`); m.mB.setAttribute('transform', `translate(0,56) rotate(${genou(Math.sin(phase))})`);
    m.bA.setAttribute('transform', `rotate(${-a * .8})`);
    const brasB = coucou ? -150 + Math.sin(t * 9) * 22 * coucou : lerp(a * .8, -62, tel);
    m.bB.setAttribute('transform', `rotate(${brasB})`);
    m.corps.setAttribute('transform', `translate(0,${-Math.abs(Math.sin(phase)) * 5 * marche})`);
    if (m.tel) m.tel.setAttribute('opacity', tel.toFixed(2));
  }

  // textes : [début, fin] en progression
  const PLAGES = legendes.map(l => [Number(l.dataset.de), Number(l.dataset.a)]);
  const MOTS = mots.map(m => [Number(m.dataset.de), Number(m.dataset.a)]);
  const IMAGES = imgs.map(i => [Number(i.dataset.de), Number(i.dataset.a)]);

  let cible = 0, affiche = 0, enBoucle = false, vw = innerWidth, vh = innerHeight;
  function mesurer() { vw = racine.querySelector('.scene').clientWidth; vh = racine.querySelector('.scene').clientHeight; svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`); }
  function lireDefilement() {
    const r = racine.getBoundingClientRect();
    cible = clamp(-r.top / (r.height - innerHeight));
    if (!enBoucle) { enBoucle = true; requestAnimationFrame(boucle); }
  }
  function boucle(now) {
    affiche += (cible - affiche) * .12;
    if (Math.abs(cible - affiche) < .0004) affiche = cible;
    dessiner(affiche, now / 1000);
    const visible = racine.getBoundingClientRect().bottom > 0 && racine.getBoundingClientRect().top < innerHeight;
    if (affiche !== cible || visible) requestAnimationFrame(boucle); else enBoucle = false;
  }

  function dessiner(p, t) {
    // ---- héros : marche jusqu'à la box puis entre ----
    const tMarche = seg(p, .02, .5);
    let hx = lerp(380, 2318, tMarche), hy = SOL, hs = 1, hOp = 1;
    const tEntre = seg(p, .565, .64);
    if (tEntre > 0) { hx = lerp(2318, CENTRE_PORTE.x, doux(tEntre)); hy = lerp(SOL, PORTE.y + PORTE.h, doux(tEntre)); hs = lerp(1, .9, tEntre); hOp = 1 - seg(p, .61, .645); }
    const marcheH = (tMarche > 0 && tMarche < 1) || (tEntre > 0 && tEntre < 1) ? 1 : 0;
    const tel = Math.min(seg(p, .17, .2), 1 - seg(p, .29, .32));
    poser(P.heros, { phase: (hx + hy) / 30, marche: marcheH * (1 - tel * .35), tel });
    el.heros.setAttribute('transform', `translate(${hx},${hy}) scale(${hs})`); el.heros.setAttribute('opacity', hOp);
    if (P.heros.ombre) P.heros.ombre.setAttribute('opacity', tEntre > 0 ? .2 : .45);

    // ---- les amis attendent, font coucou, puis entrent ----
    const coucou = Math.min(seg(p, .4, .43), 1 - seg(p, .49, .51));
    const tAmie = seg(p, .51, .58), tAmi = seg(p, .53, .6);
    const ax = tAmie > 0 ? lerp(2205, CENTRE_PORTE.x, doux(tAmie)) : 2205, ay = lerp(SOL, PORTE.y + PORTE.h, doux(tAmie));
    poser(P.amie, { phase: ax / 30 + t * 0, marche: tAmie > 0 && tAmie < 1 ? 1 : 0, coucou, t });
    el.amie.setAttribute('transform', `translate(${ax},${ay}) scale(${-lerp(1, .9, tAmie)},${lerp(1, .9, tAmie)})`);
    el.amie.setAttribute('opacity', 1 - seg(p, .56, .585));
    const bx = tAmi > 0 ? lerp(2255, CENTRE_PORTE.x, doux(tAmi)) : 2255, by = lerp(SOL, PORTE.y + PORTE.h, doux(tAmi));
    poser(P.ami, { phase: bx / 30 + 1.5, marche: tAmi > 0 && tAmi < 1 ? 1 : 0, coucou: coucou * .8, t: t + .7 });
    el.ami.setAttribute('transform', `translate(${bx},${by}) scale(${lerp(1, .9, tAmi)})`);
    el.ami.setAttribute('opacity', 1 - seg(p, .58, .605));

    // ---- l'enseigne s'allume (avec un petit grésillement) ----
    const allume = seg(p, .36, .44);
    const gresille = allume > 0 && allume < 1 ? (Math.sin(t * 40) > .2 ? 1 : .25) : 1;
    el.enseigne.setAttribute('opacity', (allume * .75 * gresille).toFixed(2));
    el.logoGlow.setAttribute('opacity', (seg(p, .4, .46) * gresille).toFixed(2));
    el.haloBox.setAttribute('opacity', (allume * .55).toFixed(2));
    el.haloSol.setAttribute('opacity', (allume * .8).toFixed(2));

    // ---- la porte s'ouvre ----
    const ouvre = doux(seg(p, .5, .56));
    el.porteZone.setAttribute('opacity', p > .495 ? 1 : 0);
    el.porte.setAttribute('transform', `translate(${PORTE.x},0) scale(${lerp(1, .12, ouvre)},1) skewY(${-8 * ouvre}) translate(${-PORTE.x},0)`);
    el.rayon.setAttribute('opacity', (ouvre * .9).toFixed(2));

    // ---- caméra : suit le héros, puis plonge dans la porte ----
    const S = Math.max(vw / 1600, vh / H * (vw < vh ? .8 : 1));
    const zoom = lerp(1, 18, entree(seg(p, .58, .69)));
    const demi = vw / (2 * S * zoom);
    const decal = Math.min(180, demi * .25);
    let cx = clamp(hx + decal, demi, W - demi), cy = H / 2;
    cx = lerp(cx, clamp(2450, demi, W - demi), doux(seg(p, .36, .47)));
    const vers = doux(seg(p, .5, .62));
    cx = lerp(cx, CENTRE_PORTE.x, vers); cy = lerp(cy, CENTRE_PORTE.y, vers);
    camera.setAttribute('transform', `translate(${vw / 2},${vh / 2}) scale(${S * zoom}) translate(${-cx},${-cy})`);
    el.loin.setAttribute('transform', `translate(${(cx - 1600) * .62},0)`);
    el.cielL.setAttribute('transform', `translate(${(cx - 1600) * .85},0)`);
    el.milieu.setAttribute('transform', `translate(${(cx - 1600) * .25},0)`);
    svg.style.opacity = 1 - seg(p, .68, .7);

    // ---- bulle du téléphone, au-dessus de la tête du héros ----
    const bOp = Math.min(seg(p, .19, .21), 1 - seg(p, .3, .32));
    bulle.style.opacity = bOp;
    if (bOp > 0) {
      const sx = vw / 2 + (hx + 30 - cx) * S * zoom, sy = vh / 2 + (hy - 290 - cy) * S * zoom;
      bulle.style.transform = `translate(${Math.min(sx, vw - bulle.offsetWidth - 12)}px,${sy - bulle.offsetHeight}px) scale(${.85 + bOp * .15})`;
    }

    // ---- lumière, puis intérieur ----
    flash.style.opacity = Math.min(seg(p, .62, .68), 1 - seg(p, .69, .74));
    dedans.style.opacity = seg(p, .67, .7);
    IMAGES.forEach(([a, b], i) => {
      const o = fondu(p, a, b, .02);
      imgs[i].style.opacity = o;
      imgs[i].style.transform = `scale(${lerp(1.18, 1, seg(p, a, b))})`;
    });
    ambiance.style.background = `radial-gradient(80% 70% at 50% 40%, hsl(${(270 + p * 900) % 360} 90% 60%), transparent 70%)`;
    MOTS.forEach(([a, b], i) => {
      const o = fondu(p, a, b, .015);
      mots[i].style.opacity = o; mots[i].style.transform = `translateY(${(1 - o) * 40}px)`;
    });

    // ---- textes ----
    PLAGES.forEach(([a, b], i) => {
      const o = fondu(p, a, b, .02);
      legendes[i].style.opacity = o;
      legendes[i].style.transform = `translate(-50%, ${(1 - o) * 24}px)`;
    });
    const f = seg(p, .955, .985);
    fin.style.opacity = f; fin.classList.toggle('actif', f > .5);
    progres.style.transform = `scaleX(${p})`;
    indice.style.opacity = 1 - seg(p, .005, .03);
  }

  mesurer();
  addEventListener('resize', () => { mesurer(); dessiner(affiche, performance.now() / 1000); }, { passive: true });
  addEventListener('scroll', lireDefilement, { passive: true });
  lireDefilement();
  // fait vivre les amis (coucou) même quand on ne défile pas
  setInterval(() => { const r = racine.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0 && !enBoucle) { enBoucle = true; requestAnimationFrame(boucle); } }, 500);
}
