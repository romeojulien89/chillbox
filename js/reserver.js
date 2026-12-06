import { CONFIG } from './config.js';
import { ouvrirMagasin, ErreurCreneau, ErreurClient, formule } from './donnees.js';
import { enHeuresCreuses } from './tarifs.js';
import { jourISO, ajouterJours, debutJour, dateCourte, dateLongue, heure, prix, creneaux, lienWhatsApp, JOUR, HEURE, MIN } from './temps.js';

const $ = id => document.getElementById(id);
const echap = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const etat = { formule: null, jour: null, debut: null, box: CONFIG.boxes[0].code, experience: '', options: {}, devis: null };
let magasin;

function activer(id, oui = true) { $(id).classList.toggle('inactive', !oui); }

// ---------- textes tirés des réglages ----------
function dessinerTarifs() {
  const hc = CONFIG.heuresCreuses, fi = CONFIG.fidelite, pa = CONFIG.parrainage, pr = CONFIG.prolongation;
  const jours = ['', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  const plage = hc.jours.length > 1 ? `du ${jours[hc.jours[0]]} au ${jours[hc.jours[hc.jours.length - 1]]}` : jours[hc.jours[0]];
  $('bons-plans').innerHTML = `
    <div class="bon"><div class="grand">-${hc.reduction} %</div><h3>Heures creuses</h3><p>${plage}, de ${hc.de}h à ${hc.a}h. Appliqué tout seul au moment de réserver.</p></div>
    <div class="bon"><div class="grand">${fi.toutesLes}e = -${fi.reduction} %</div><h3>Fidélité</h3><p>Votre ${fi.toutesLes}e session est à moitié prix. On compte pour vous avec votre numéro.</p></div>
    <div class="bon"><div class="grand">${prix(pa.filleul).replace(' F', '')} F</div><h3>Parrainage</h3><p>Votre ami a ${prix(pa.filleul)} de réduction, vous gagnez ${prix(pa.parrain)} de crédit après sa venue.</p></div>
    <div class="bon"><div class="grand">+1 h</div><h3>Prolongation sur place</h3><p>Vous voulez rester ? ${prix(pr.prix)} l'heure en plus, si la box est libre après vous.</p></div>`;
  $('extras-liste').innerHTML = CONFIG.options.map(o => `<span>${echap(o.nom)}<b>${prix(o.prix)}</b></span>`).join('');
  if (CONFIG.acompte > 0) {
    $('etape-acompte').textContent = `${prix(CONFIG.acompte)} d'acompte suffisent pour garder votre créneau, le reste se paie sur place.`;
    $('regles').innerHTML = `J'accepte les <a href="legal.html#cgv" target="_blank" rel="noopener">conditions de vente</a> : acompte de ${prix(CONFIG.acompte)} pour confirmer, report possible jusqu'à 24 h avant, fin de session à l'heure prévue, matériel à respecter.`;
  } else {
    $('etape-acompte').textContent = 'Le créneau est gardé 30 minutes, le temps de payer depuis votre téléphone.';
  }
}

function dessinerFormules() {
  $('formules-choix').innerHTML = CONFIG.formules.map(f => `
    <button type="button" class="formule" data-code="${f.code}">
      <div class="duree">${f.heures} h</div>
      <div class="montant">${prix(f.prix)}</div>
      <div class="detail">par box, jusqu'à ${CONFIG.maxPersonnes} personnes</div>
    </button>`).join('');
  $('formules-choix').onclick = e => { const b = e.target.closest('.formule'); if (b) choisirFormule(b); };
  if (CONFIG.boxes.length > 1) {
    $('boxes-zone').classList.remove('cache');
    $('boxes-choix').innerHTML = CONFIG.boxes.map(b => `<button type="button" class="chip ${b.code === etat.box ? 'choisie' : ''}" data-box="${b.code}">${echap(b.nom)}</button>`).join('');
    $('boxes-choix').onclick = async e => {
      const b = e.target.closest('[data-box]'); if (!b) return;
      etat.box = b.dataset.box; etat.debut = null;
      document.querySelectorAll('#boxes-choix .chip').forEach(x => x.classList.toggle('choisie', x === b));
      await chargerOccupes(); dessinerCalendrier(); dessinerJours(); if (etat.jour) dessinerHeures();
    };
  }
}

function choisirFormule(b) {
  etat.formule = formule(b.dataset.code);
  document.querySelectorAll('.formule').forEach(x => x.classList.toggle('choisie', x === b));
  activer('e-jour'); dessinerJours();
  if (etat.jour) dessinerHeures();
  majDevis();
}

document.querySelectorAll('[data-formule]').forEach(a => a.addEventListener('click', () => {
  const b = document.querySelector(`.formule[data-code="${a.dataset.formule}"]`);
  if (b) choisirFormule(b);
}));
$('g-avant').onclick = () => $('galerie-defile').scrollBy({ left: -Math.min(540, innerWidth * .8), behavior: 'smooth' });
$('g-apres').onclick = () => $('galerie-defile').scrollBy({ left: Math.min(540, innerWidth * .8), behavior: 'smooth' });
$('pied-wa').href = lienWhatsApp(CONFIG.whatsapp, 'Bonjour, je voudrais des informations sur la Chill Box.');

// ---------- calendrier public ----------
let occupesCache = null, semaine = 0;
async function chargerOccupes() {
  const t0 = debutJour(jourISO(Date.now())).getTime();
  try { occupesCache = await magasin.occupes(t0 - JOUR, t0 + (CONFIG.joursOuverts + 1) * JOUR, etat.box); }
  catch { occupesCache = null; }
}
function dessinerCalendrier() {
  const g = $('dispo-grille');
  if (!occupesCache) { g.innerHTML = '<div class="vide" style="grid-column:1/-1">Calendrier indisponible pour le moment.</div>'; return; }
  const auj = jourISO(Date.now());
  const premier = ajouterJours(auj, semaine * 7);
  const nbSemaines = Math.ceil(CONFIG.joursOuverts / 7);
  $('d-avant').disabled = semaine === 0; $('d-apres').disabled = semaine >= nbSemaines - 1;
  const dernier = ajouterJours(premier, 6);
  $('d-titre').textContent = `${dateCourte(debutJour(premier)).num} ${dateCourte(debutJour(premier)).mois} – ${dateCourte(debutJour(dernier)).num} ${dateCourte(debutJour(dernier)).mois}`;
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(premier, i));
  const limite = debutJour(ajouterJours(auj, CONFIG.joursOuverts)).getTime();
  let html = '<div></div>' + jours.map(iso => { const d = dateCourte(debutJour(iso)); return `<div class="tete-j ${iso === auj ? 'auj' : ''}">${iso === auj ? 'auj.' : d.jour}<b>${d.num}</b></div>`; }).join('');
  for (let h = CONFIG.ouverture; h < CONFIG.fermeture; h++) {
    html += `<div class="h">${String(h % 24).padStart(2, '0')}h</div>`;
    for (const iso of jours) {
      const t = debutJour(iso).getTime() + h * HEURE, f = t + HEURE;
      const pris = occupesCache.some(o => new Date(o.start_at).getTime() < f && new Date(o.end_at).getTime() > t);
      const ferme = f <= Date.now() + CONFIG.delaiMinMin * MIN || t >= limite;
      const hc = enHeuresCreuses(t);
      if (ferme) html += `<div class="case-h ferme" title="Passé"></div>`;
      else if (pris) html += `<div class="case-h pris" title="Réservé">Réservé</div>`;
      else html += `<button type="button" class="case-h libre ${hc ? 'creuse' : ''}" data-t="${t}" title="${dateLongue(t)} à ${heure(t)} : libre${hc ? ', heures creuses -' + CONFIG.heuresCreuses.reduction + ' %' : ''}" aria-label="${dateLongue(t)} à ${heure(t)}, libre${hc ? ', heures creuses' : ''}"></button>`;
    }
  }
  g.innerHTML = html;
}
$('d-avant').onclick = () => { semaine = Math.max(0, semaine - 1); dessinerCalendrier(); };
$('d-apres').onclick = () => { semaine++; dessinerCalendrier(); };
$('dispo-grille').onclick = async e => {
  const c = e.target.closest('button.case-h'); if (!c) return;
  const t = Number(c.dataset.t);
  const code = etat.formule ? etat.formule.code : CONFIG.formules[0].code;
  choisirFormule(document.querySelector(`.formule[data-code="${code}"]`));
  etat.jour = jourISO(t); etat.debut = null;
  activer('e-heure'); activer('e-infos', false);
  dessinerJours();
  await dessinerHeures();
  const b = document.querySelector(`.heure[data-t="${t}"]`);
  if (b && !b.disabled) b.click();
  else { $('e-heure').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
};

function dessinerJours() {
  const auj = jourISO(Date.now());
  const html = [];
  for (let i = 0; i < CONFIG.joursOuverts; i++) {
    const iso = ajouterJours(auj, i), d = dateCourte(debutJour(iso));
    const j = i === 0 ? 'auj.' : i === 1 ? 'demain' : d.jour;
    let info = '';
    if (etat.formule && occupesCache) {
      const n = creneaux(iso, etat.formule.heures, occupesCache).filter(c => c.libre).length;
      info = n ? `<div class="dispo-j">${n} libre${n > 1 ? 's' : ''}</div>` : '<div class="dispo-j complet">complet</div>';
    }
    const complet = info.includes('complet');
    html.push(`<button type="button" class="jour ${etat.jour === iso ? 'choisie' : ''} ${complet ? 'complet' : ''}" data-iso="${iso}"><div class="j">${j}</div><div class="n">${d.num}</div><div class="m">${d.mois}</div>${info}</button>`);
  }
  $('jours').innerHTML = html.join('');
  $('jours').onclick = e => {
    const b = e.target.closest('.jour'); if (!b) return;
    etat.jour = b.dataset.iso; etat.debut = null;
    document.querySelectorAll('.jour').forEach(x => x.classList.toggle('choisie', x === b));
    activer('e-heure'); activer('e-infos', false); dessinerHeures();
  };
}

const formAttente = () => `
  <form class="attente" id="f-attente">
    <p><b>C'est complet ce jour-là.</b> Laissez votre numéro : si une place se libère, on vous écrit sur WhatsApp.</p>
    <div class="ligne2"><input name="name" required minlength="2" placeholder="Votre prénom"><input name="phone" required inputmode="tel" placeholder="07 00 00 00 00"><button class="btn btn-principal" type="submit">Me prévenir</button></div>
  </form>`;

async function dessinerHeures() {
  if (!etat.formule || !etat.jour) return;
  $('heures').innerHTML = '<div class="vide">Chargement des créneaux…</div>';
  const base = debutJour(etat.jour).getTime();
  try {
    const occ = await magasin.occupes(base - JOUR, base + 2 * JOUR, etat.box);
    const liste = creneaux(etat.jour, etat.formule.heures, occ);
    chargerOccupes().then(() => { dessinerCalendrier(); });
    const libres = liste.filter(c => c.libre);
    const futurs = liste.filter(c => c.libre || c.debut.getTime() > Date.now());
    let html = futurs.map(c => {
      const hc = c.libre && enHeuresCreuses(c.debut);
      return `<button type="button" class="heure" data-t="${c.debut.getTime()}" ${c.libre ? '' : 'disabled'}>${heure(c.debut)}<small>→ ${heure(c.fin)}</small>${hc ? `<span class="hc">-${CONFIG.heuresCreuses.reduction} %</span>` : ''}</button>`;
    }).join('');
    if (!libres.length) html = (futurs.length ? html : '') + formAttente();
    $('heures').innerHTML = html;
    const fa = $('f-attente');
    if (fa) fa.onsubmit = async ev => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(fa));
      try {
        await magasin.demande({ type: 'attente', name: d.name, phone: d.phone, date: etat.jour, formula: etat.formule.code, details: `Formule ${etat.formule.heures} h, ${dateLongue(debutJour(etat.jour))}` });
        fa.innerHTML = `<p style="margin:0"><b>C'est noté, ${echap(d.name)}.</b> Nous vous écrivons sur WhatsApp dès qu'une place se libère le ${dateLongue(debutJour(etat.jour))}.</p>`;
      } catch { fa.querySelector('p').textContent = 'Envoi impossible. Écrivez-nous sur WhatsApp.'; }
    };
  } catch (err) {
    $('heures').innerHTML = `<div class="vide">Impossible de charger les créneaux. Vérifiez votre connexion et réessayez.</div>`;
  }
}

$('heures').onclick = e => {
  const b = e.target.closest('.heure'); if (!b || b.disabled) return;
  etat.debut = new Date(Number(b.dataset.t));
  document.querySelectorAll('.heure').forEach(x => x.classList.toggle('choisie', x === b));
  activer('e-infos'); majDevis();
  $('e-infos').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// ---------- formulaire : expérience, options, code, prix en direct ----------
$('personnes').innerHTML = Array.from({ length: CONFIG.maxPersonnes }, (_, i) =>
  `<option ${i + 1 === CONFIG.maxPersonnes ? 'selected' : ''}>${i + 1}</option>`).join('');
function dessinerChampsForm() {
  $('exp-choix').innerHTML = CONFIG.experiences.map(x => `<button type="button" class="chip" data-exp="${echap(x)}" aria-pressed="false">${echap(x)}</button>`).join('');
  $('exp-choix').onclick = e => {
    const b = e.target.closest('[data-exp]'); if (!b) return;
    etat.experience = etat.experience === b.dataset.exp ? '' : b.dataset.exp;
    document.querySelectorAll('#exp-choix .chip').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.exp === etat.experience)));
  };
  $('options').innerHTML = CONFIG.options.map(o => `<label class="opt"><input type="checkbox" value="${o.code}"><span class="nom">${echap(o.nom)}</span><span class="p">+ ${prix(o.prix)}</span></label>`).join('');
  $('options').onchange = () => {
    etat.options = {};
    document.querySelectorAll('#options input:checked').forEach(i => { etat.options[i.value] = 1; });
    majDevis();
  };
  $('source').innerHTML = '<option value="">Choisir…</option>' + CONFIG.sources.map(s => `<option>${echap(s)}</option>`).join('');
}

let minuteur = null;
const majDevisBientot = () => { clearTimeout(minuteur); minuteur = setTimeout(majDevis, 400); };
$('tel').addEventListener('input', majDevisBientot);
$('tel').addEventListener('change', majDevis);
$('appliquer').onclick = () => majDevis(true);
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); majDevis(true); } });
$('code').addEventListener('input', () => { if (!$('code').value.trim()) majDevisBientot(); });

let numDevis = 0;
async function majDevis(montrerCode = false) {
  if (!etat.formule || !etat.debut) return;
  const fin = new Date(etat.debut.getTime() + etat.formule.heures * HEURE);
  $('recap').innerHTML = `
    <dt>Formule</dt><dd>${etat.formule.heures} heures</dd>
    <dt>Date</dt><dd style="text-transform:capitalize">${dateLongue(etat.debut)}</dd>
    <dt>Horaire</dt><dd>${heure(etat.debut)} → ${heure(fin)}</dd>
    ${CONFIG.boxes.length > 1 ? `<dt>Box</dt><dd>${echap(CONFIG.boxes.find(b => b.code === etat.box).nom)}</dd>` : ''}`;
  const n = ++numDevis;
  const phone = $('tel').value.trim(), code = $('code').value.trim().toUpperCase();
  let d;
  try { d = await magasin.devis({ phone: phone.replace(/\D/g, '').length >= 8 ? phone : '', formula: etat.formule.code, start: etat.debut, options: etat.options, code }); }
  catch { return; }
  if (n !== numDevis) return;
  etat.devis = d;
  // message du code
  const cm = $('code-msg');
  if (!code) { cm.textContent = ''; cm.className = 'code-msg'; }
  else if (d.codeRefuse) { cm.textContent = d.codeRefuse; cm.className = 'code-msg ko'; }
  else if (d.cadeau) { cm.textContent = `Carte cadeau acceptée : ${prix(d.cadeau)} utilisés.`; cm.className = 'code-msg ok'; }
  else if (d.reduction && /Code|Parrainage/.test(d.reduction.libelle)) { cm.textContent = `Code accepté : -${prix(d.reduction.montant)}.`; cm.className = 'code-msg ok'; }
  else if (montrerCode || code) { cm.textContent = 'Code valable, mais une réduction plus forte s\'applique déjà (une seule réduction à la fois).'; cm.className = 'code-msg'; }
  // client connu
  const nc = $('note-client');
  if (phone.replace(/\D/g, '').length >= 8) {
    let info = null; try { info = await magasin.infoClient(phone); } catch { /* ignoré */ }
    if (n !== numDevis) return;
    const morceaux = [];
    if (info && info.visites > 0) morceaux.push(`Bon retour ! Vous êtes venus ${info.visites} fois.`);
    if (d.reduction && d.reduction.libelle.startsWith('Fidélité')) morceaux.push(`Cette session compte pour votre fidélité : -${CONFIG.fidelite.reduction} %.`);
    else if (info && info.visites > 0) { const r = CONFIG.fidelite.toutesLes - (info.visites % CONFIG.fidelite.toutesLes) - 1; if (r > 0) morceaux.push(`Encore ${r} session${r > 1 ? 's' : ''} avant votre réduction fidélité de ${CONFIG.fidelite.reduction} %.`); }
    if (info && info.credit > 0) morceaux.push(`Vous avez ${prix(info.credit)} de crédit, déduit automatiquement.`);
    nc.textContent = morceaux.join(' '); nc.classList.toggle('cache', !morceaux.length);
  } else nc.classList.add('cache');
  // totaux
  const l = (a, b, cls = '') => `<div class="l ${cls}"><span>${a}</span><span>${b}</span></div>`;
  let h = l(`Formule ${etat.formule.heures} h`, prix(d.base));
  if (d.reduction) h += l(echap(d.reduction.libelle), '- ' + prix(d.reduction.montant), 'moins');
  for (const o of d.optionsLignes || []) h += l(echap(o.libelle), '+ ' + prix(o.montant));
  if (d.credit) h += l('Votre crédit', '- ' + prix(d.credit), 'moins');
  if (d.cadeau) h += l('Carte cadeau', '- ' + prix(d.cadeau), 'moins');
  h += l('Total', prix(d.total), 'total');
  if (d.total > 0 && d.acompte < d.total) h += l('À payer maintenant (acompte)', prix(d.acompte), 'acompte') + l('Reste à payer sur place', prix(d.reste));
  else if (d.total > 0) h += l('À payer maintenant', prix(d.acompte), 'acompte');
  $('totaux').innerHTML = h;
  $('valider').textContent = d.total <= 0 ? 'Confirmer ma réservation' : d.acompte < d.total ? `Réserver et payer l'acompte` : 'Réserver et payer';
}

$('form').onsubmit = async e => {
  e.preventDefault();
  $('erreur').textContent = '';
  const d = Object.fromEntries(new FormData(e.target));
  if (String(d.phone).replace(/\D/g, '').length < 8) { $('erreur').textContent = 'Numéro WhatsApp incomplet.'; return; }
  if (etat.devis && etat.devis.codeRefuse && d.code) { $('erreur').textContent = 'Le code saisi n\'est pas valable : corrigez-le ou effacez-le.'; return; }
  const texte = $('valider').textContent;
  $('valider').disabled = true; $('valider').textContent = 'Réservation en cours…';
  try {
    const r = await magasin.reserver({ name: d.name, phone: d.phone, guests: d.guests, formula: etat.formule.code, start: etat.debut, box: etat.box,
      options: etat.options, code: String(d.code || '').trim().toUpperCase(), experience: etat.experience, source: d.source });
    afficherFin(r, d);
  } catch (err) {
    $('erreur').textContent = (err instanceof ErreurCreneau || err instanceof ErreurClient) ? err.message : 'Un problème est survenu. Réessayez ou écrivez-nous sur WhatsApp.';
    if (err instanceof ErreurCreneau) { etat.debut = null; activer('e-infos', false); dessinerHeures(); $('e-heure').scrollIntoView({ behavior: 'smooth' }); }
  } finally {
    $('valider').disabled = false; $('valider').textContent = texte;
  }
};

function agendaGoogle(r) {
  const f = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const p = new URLSearchParams({ action: 'TEMPLATE', text: 'Chill Box ' + r.ref, dates: `${f(r.start_at)}/${f(r.end_at)}`,
    details: `Réservation ${r.ref}. Arrivez 5 minutes avant. WhatsApp : +${CONFIG.whatsapp}`, location: CONFIG.adresse || 'Chill Box, Abidjan' });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}

function lienPaiement(el, numEl, montant, ref) {
  if (CONFIG.lienWave) { el.href = CONFIG.lienWave; el.classList.remove('cache'); numEl.classList.add('cache'); }
  else {
    el.classList.add('cache'); numEl.classList.remove('cache');
    numEl.textContent = CONFIG.numeroWave ? `Payez ${prix(montant)} par Wave au ${CONFIG.numeroWave}, motif ${ref}.` : 'Le lien Wave sera ajouté bientôt. Écrivez-nous sur WhatsApp pour payer.';
  }
}

let ticFin = null;
function afficherFin(r, d) {
  $('parcours').classList.add('cache'); $('fin').classList.remove('cache');
  setTimeout(() => $('fin').scrollIntoView({ behavior: 'instant', block: 'start' }), 60);
  const quand = `${dateLongue(r.start_at)}, ${heure(r.start_at)} → ${heure(r.end_at)}`;
  $('f-ref').textContent = r.ref; $('f-ref2').textContent = r.ref;
  $('f-quand').textContent = quand.charAt(0).toUpperCase() + quand.slice(1);
  const extras = (r.details && r.details.optionsLignes || []).map(o => o.libelle);
  $('f-quoi').textContent = [etat.experience, ...extras].filter(Boolean).join(' · ');
  const rien = r.total <= 0 || r.acompte <= 0;
  $('f-bloc-paiement').classList.toggle('cache', rien); $('f-deja').classList.toggle('cache', !rien);
  $('f-liberation').classList.toggle('cache', rien);
  $('f-wa').textContent = rien ? 'Prévenir la Chill Box sur WhatsApp' : 'J\'ai payé, prévenir la Chill Box';
  $('f-montant').textContent = prix(r.acompte);
  $('f-reste').textContent = r.reste > 0 ? `Acompte à payer maintenant. Le reste, ${prix(r.reste)}, se paie sur place (total ${prix(r.total)}).` : 'Montant total de votre réservation.';
  $('f-blocage').textContent = CONFIG.blocageMin;
  if (rien) { $('f-wave').classList.add('cache'); $('f-wave-num').classList.add('cache'); } else lienPaiement($('f-wave'), $('f-wave-num'), r.acompte, r.ref);
  const msg = rien ? `Bonjour, je viens de réserver ${r.ref} (${quand}), réglé avec mon crédit ou ma carte cadeau. Nom : ${d.name}.`
    : `Bonjour, je viens de payer ${prix(r.acompte)} par Wave pour la réservation ${r.ref} (${quand}). Nom : ${d.name}.`;
  $('f-wa').href = lienWhatsApp(CONFIG.whatsapp, msg);
  $('f-agenda').href = agendaGoogle(r);
  // parrainage
  if (r.parrain_code) {
    $('f-parrain').textContent = r.parrain_code;
    $('f-parrain-txt').textContent = `Partagez-le : vos amis ont ${prix(CONFIG.parrainage.filleul)} de réduction sur leur 1re session, et vous gagnez ${prix(CONFIG.parrainage.parrain)} de crédit quand ils sont venus.`;
    const site = location.href.split('#')[0];
    $('f-parrain-wa').href = `https://wa.me/?text=${encodeURIComponent(`Viens tester la Chill Box (karaoké, jeu, cinéma) ! Avec mon code ${r.parrain_code} tu as ${prix(CONFIG.parrainage.filleul)} de réduction sur ta 1re session : ${site}`)}`;
  }
  clearTimeout(ticFin);
  const limite = Date.now() + CONFIG.blocageMin * MIN;
  const tic = () => {
    const reste = Math.max(0, limite - Date.now());
    $('f-compte').textContent = reste ? `Créneau gardé encore ${Math.floor(reste / 60000)} min ${String(Math.floor(reste / 1000) % 60).padStart(2, '0')} s` : 'Délai dépassé : écrivez-nous sur WhatsApp';
    if (reste) ticFin = setTimeout(tic, 1000);
  };
  if (!rien) tic();
}
$('f-nouvelle').onclick = () => {
  clearTimeout(ticFin);
  $('fin').classList.add('cache'); $('parcours').classList.remove('cache');
  etat.debut = null; activer('e-infos', false); $('form').reset(); etat.options = {}; etat.experience = '';
  dessinerChampsForm(); $('totaux').innerHTML = ''; $('code-msg').textContent = '';
  dessinerHeures(); $('e-heure').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// ---------- carte cadeau ----------
let montantCadeau = CONFIG.cartesCadeaux[1] || CONFIG.cartesCadeaux[0];
function dessinerCadeaux() {
  $('montants-cadeau').innerHTML = CONFIG.cartesCadeaux.map(m => `<button type="button" class="chip ${m === montantCadeau ? 'choisie' : ''}" data-m="${m}">${prix(m)}</button>`).join('');
}
$('montants-cadeau').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; montantCadeau = Number(b.dataset.m); dessinerCadeaux(); };
$('form-cadeau').onsubmit = async e => {
  e.preventDefault(); $('cadeau-erreur').textContent = '';
  const d = Object.fromEntries(new FormData(e.target));
  if (String(d.phone).replace(/\D/g, '').length < 8) { $('cadeau-erreur').textContent = 'Numéro WhatsApp incomplet.'; return; }
  try {
    const r = await magasin.demande({ type: 'cadeau', name: d.name, phone: d.phone, montant: montantCadeau, beneficiaire: d.beneficiaire });
    const ok = $('cadeau-ok'); ok.classList.remove('cache');
    ok.innerHTML = `<div class="note" style="color:var(--gris2)">Numéro de votre carte</div><div class="code-parrain">${echap(r.code)}</div>
      <p style="margin:8px 0 0">Payez <b>${prix(r.montant)}</b> par Wave avec le motif <b>${echap(r.code)}</b>. Dès réception, la carte est activée et nous vous l'envoyons sur WhatsApp, prête à offrir.</p>
      <div class="pile"><a class="btn btn-wave btn-large" id="c-wave" target="_blank" rel="noopener">Payer avec Wave</a><p class="note cache" id="c-wave-num" style="color:var(--gris2)"></p>
      <a class="btn btn-wa btn-large" target="_blank" rel="noopener" href="${lienWhatsApp(CONFIG.whatsapp, `Bonjour, j'ai payé ${prix(r.montant)} pour la carte cadeau ${r.code}${d.beneficiaire ? ' (pour ' + d.beneficiaire + ')' : ''}. Nom : ${d.name}.`)}">J'ai payé, prévenir la Chill Box</a></div>`;
    lienPaiement($('c-wave'), $('c-wave-num'), r.montant, r.code);
    e.target.querySelector('button[type=submit]').classList.add('cache');
  } catch { $('cadeau-erreur').textContent = 'Envoi impossible. Écrivez-nous sur WhatsApp.'; }
};

// ---------- devis entreprises ----------
$('form-devis').onsubmit = async e => {
  e.preventDefault(); $('devis-erreur').textContent = '';
  const d = Object.fromEntries(new FormData(e.target));
  if (String(d.phone).replace(/\D/g, '').length < 8) { $('devis-erreur').textContent = 'Numéro WhatsApp incomplet.'; return; }
  try {
    await magasin.demande({ type: 'devis', name: d.name, phone: d.phone, date: d.date || null, details: d.details });
    const ok = $('devis-ok'); ok.classList.remove('cache');
    ok.innerHTML = `<b>Demande envoyée.</b> Nous vous répondons sur WhatsApp avec un devis, en général dans la journée.
      <div class="pile"><a class="btn btn-wa btn-large" target="_blank" rel="noopener" href="${lienWhatsApp(CONFIG.whatsapp, `Bonjour, je viens de demander un devis sur le site : ${d.details}${d.date ? ' (le ' + d.date + ')' : ''}. ${d.name}.`)}">En parler tout de suite sur WhatsApp</a></div>`;
    e.target.querySelector('button[type=submit]').classList.add('cache');
  } catch { $('devis-erreur').textContent = 'Envoi impossible. Écrivez-nous sur WhatsApp.'; }
};

// ---------- avis ----------
async function dessinerAvis() {
  let avis = [];
  try { avis = await magasin.avisPublics(); } catch { return; }
  if (!avis.length) return;
  const moy = avis.reduce((s, a) => s + a.note, 0) / avis.length;
  $('avis-moyenne').innerHTML = `<b>${moy.toFixed(1).replace('.', ',')}/5</b>sur les derniers avis publiés`;
  $('avis-liste').innerHTML = avis.map(a => `<article class="avis-carte"><div class="et" aria-label="${a.note} sur 5">${'★'.repeat(a.note)}${'☆'.repeat(5 - a.note)}</div><p>« ${echap(a.texte)} »</p><div class="qui">${echap(a.prenom)}</div></article>`).join('');
}

(async () => {
  magasin = await ouvrirMagasin();
  if (magasin.demo) $('bandeau-demo').classList.remove('cache');
  dessinerTarifs(); dessinerFormules(); dessinerChampsForm(); dessinerCadeaux();
  await chargerOccupes(); dessinerCalendrier();
  dessinerAvis();
  setInterval(async () => { await chargerOccupes(); dessinerCalendrier(); }, 60000);
})();
