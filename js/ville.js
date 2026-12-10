// Abidjan en toile de fond : un morceau de l'horizon (Pyramide, BCEAO, Saint-Paul, basilique...)
// en bas de chaque section, qui glisse doucement quand on défile.
import { horizon } from './abidjan.js';

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const blocs = [...document.querySelectorAll('.bande, .pied-site')];
// chaque section montre un autre quartier de l'horizon
const DECALAGES = [-250, -1150, 300, -1700, -650, -2100, 0, -1400, -900, -300];
const NS = 'http://www.w3.org/2000/svg';
const items = blocs.map((b, i) => {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'ville-fond');
  svg.setAttribute('viewBox', '0 -640 1800 660');
  svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<g class="vf-glisse">${horizon(DECALAGES[i % DECALAGES.length])}</g><rect class="vf-sol" x="-2000" y="0" width="6000" height="40"/>`;
  b.prepend(svg);
  return { b, g: svg.querySelector('.vf-glisse') };
});

if (!calme) {
  let attente = false;
  const maj = () => {
    attente = false;
    for (const { b, g } of items) {
      const r = b.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50) continue;
      g.setAttribute('transform', `translate(${((r.top + r.height / 2 - innerHeight / 2) * .25).toFixed(1)},0)`);
    }
  };
  addEventListener('scroll', () => { if (!attente) { attente = true; requestAnimationFrame(maj); } }, { passive: true });
  maj();
}
