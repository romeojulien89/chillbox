import { CONFIG } from './config.js';
import { ouvrirMagasin, formule, resteAPayer, tel, nouveauCode } from './donnees.js';
import { calculer } from './tarifs.js';
import { jourISO, ajouterJours, debutJour, dateLongue, heure, prix, estActive, creneaux, lienWhatsApp, prenom, JOUR, HEURE, MIN } from './temps.js';

const $ = id => document.getElementById(id);
let magasin, role = null, donnees = { resas: [], paiements: [], clients: [], codes: [], cartes: [], demandes: [] }, vue = 'jour', jourPlanning = jourISO(Date.now()), boxPlanning = CONFIG.boxes[0].code;
const resas = () => donnees.resas;
const alertes = new Set();

const STATUTS = { en_attente: 'Attente acompte', paye: 'Confirmé', en_cours: 'En cours', termine: 'Terminé', annule: 'Annulé', absent: 'Absent', expire: 'Délai dépassé' };
const statutAffiche = r => (r.status === 'en_attente' && !estActive(r)) ? 'expire' : r.status;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const quand = r => `${dateLongue(r.start_at)}, ${heure(r.start_at)} → ${heure(r.end_at)}`;
const nomBox = code => (CONFIG.boxes.find(b => b.code === code) || CONFIG.boxes[0]).nom;
const MOYENS = { wave: 'Wave', especes: 'Espèces' };
const TYPES = { acompte: 'Acompte', solde: 'Solde', prolongation: 'Prolongation', option: 'Option', cadeau: 'Carte cadeau' };
const siteBase = () => location.href.replace(/admin\.html.*$/, '').split('#')[0];
const clientDe = phone => donnees.clients.find(c => c.phone === tel(phone));

// ---------- messages WhatsApp ----------
function message(type, r) {
  const p = prenom(r.name), f = formule(r.formula);
  const adresse = CONFIG.adresse ? `\nAdresse : ${CONFIG.adresse}` : '';
  const reste = resteAPayer(r);
  const opts = (r.options || []).map(o => o.libelle).join(', ');
  const cl = clientDe(r.phone);
  switch (type) {
    case 'confirmation': return `Bonjour ${p}, votre réservation Chill Box ${r.ref} est confirmée.\n${quand(r)} (${f ? f.heures + ' h' : r.formula}), ${r.guests} personne(s).${opts ? '\nOptions : ' + opts + '.' : ''}${reste ? `\nReste à payer sur place : ${prix(reste)} (Wave ou espèces).` : ''}${adresse}\nMerci d'arriver 5 minutes avant : la session se termine à l'heure prévue. À très vite !`;
    case 'rappel': return `Bonjour ${p}, petit rappel : votre session Chill Box ${r.ref} est prévue ${dateLongue(r.start_at)} à ${heure(r.start_at)}.${reste ? ` Reste à payer sur place : ${prix(reste)}.` : ''}${adresse}\nEn cas d'empêchement, prévenez-nous au plus tôt. À bientôt !`;
    case 'relance': return `Bonjour ${p}, votre créneau Chill Box du ${dateLongue(r.start_at)} à ${heure(r.start_at)} (${r.ref}) attend votre acompte de ${prix(r.deposit || r.amount)}.` + (CONFIG.lienWave ? `\nPayez avec Wave ici : ${CONFIG.lienWave} (motif : ${r.ref})` : `\nMotif du paiement Wave : ${r.ref}`);
    case 'merci': return `Merci ${p} d'être venu(e) à la Chill Box ! Votre avis nous aide beaucoup, ça prend 30 secondes : ${siteBase()}avis.html#${r.ref}` + (cl && cl.parrain_code ? `\nEt votre code parrain ${cl.parrain_code} : vos amis ont ${prix(CONFIG.parrainage.filleul)} de réduction, vous gagnez ${prix(CONFIG.parrainage.parrain)} de crédit quand ils viennent.` : '') + '\nÀ très vite !';
    default: return `Bonjour ${p}, `;
  }
}
const lienMsg = (type, r) => lienWhatsApp(r.phone, message(type, r));

// ---------- son ----------
let audio;
function bip(n = 2) {
  try {
    audio = audio || new AudioContext();
    for (let i = 0; i < n; i++) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
      const t = audio.currentTime + i * 0.35;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.start(t); o.stop(t + 0.3);
    }
  } catch { /* pas de son */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
$('son').onclick = () => { audio = audio || new AudioContext(); audio.resume(); bip(1); toast('Son des alertes activé'); };

// ---------- fenêtres ----------
function demander(texte) {
  return new Promise(ok => {
    const fond = document.createElement('div');
    fond.className = 'modal';
    fond.innerHTML = `<div class="modal-boite"><p></p><div class="actions"><button class="btn btn-ligne" data-r="0">Non</button><button class="btn btn-principal" data-r="1">Oui</button></div></div>`;
    fond.querySelector('p').textContent = texte;
    fond.onclick = e => { const b = e.target.closest('[data-r]'); if (b || e.target === fond) { fond.remove(); ok(b?.dataset.r === '1'); } };
    document.body.appendChild(fond);
  });
}
// Fenêtre avec formulaire : renvoie les valeurs, ou null si annulé
function formulaire(titre, html, valider = 'Valider') {
  return new Promise(ok => {
    const fond = document.createElement('div');
    fond.className = 'modal';
    fond.innerHTML = `<form class="modal-boite large"><h3></h3>${html}<div class="actions"><button type="button" class="btn btn-ligne" data-r="0">Annuler</button><button class="btn btn-principal">${valider}</button></div></form>`;
    fond.querySelector('h3').textContent = titre;
    const f = fond.querySelector('form');
    const fermer = v => { fond.remove(); ok(v); };
    fond.onclick = e => { if (e.target === fond || e.target.closest('[data-r="0"]')) fermer(null); };
    f.onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      f.querySelectorAll('input[type=checkbox]').forEach(c => { d[c.name] = c.checked; });
      fermer(d);
    };
    document.body.appendChild(fond);
    const premier = f.querySelector('input,select,textarea'); if (premier) premier.focus();
  });
}
function toast(t) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d);
  setTimeout(() => d.remove(), 2800);
}
const choixMoyen = (def = 'wave') => `<label class="champ"><span>Moyen</span><select name="moyen">${Object.entries(MOYENS).map(([k, v]) => `<option value="${k}" ${k === def ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;

async function encaisserFenetre(r, montant, type, titre) {
  const d = await formulaire(titre || `Encaisser · ${r.ref}`, `
    <p class="note">${esc(r.name)} · total ${prix(r.amount)} · déjà payé ${prix(r.paid_amount || 0)}</p>
    <label class="champ"><span>Montant reçu (F)</span><input name="montant" type="number" min="0" step="500" value="${montant}" required></label>
    ${choixMoyen(type === 'acompte' ? 'wave' : 'especes')}
    <label class="champ"><span>Pour</span><select name="type">${Object.entries(TYPES).filter(([k]) => k !== 'cadeau').map(([k, v]) => `<option value="${k}" ${k === type ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    ${type === 'acompte' ? '<p class="note">Vérifiez dans l\'appli Wave Business que le paiement est arrivé avec ce numéro de réservation.</p>' : ''}`, 'Encaisser');
  if (!d || !Number(d.montant)) return false;
  await magasin.encaisser(r.id, Number(d.montant), d.moyen, d.type);
  toast(`${prix(Number(d.montant))} encaissés (${MOYENS[d.moyen]})`);
  return true;
}

// ---------- carte réservation ----------
function carte(r, { date = false } = {}) {
  const s = statutAffiche(r);
  const reste = resteAPayer(r);
  const b = [];
  if (s === 'en_attente' || s === 'expire') {
    b.push(`<button class="btn btn-principal btn-petit" data-act="acompte" data-id="${r.id}">Acompte reçu</button>`);
    b.push(`<a class="btn btn-wa btn-petit" target="_blank" href="${lienMsg('relance', r)}">Relancer</a>`);
    b.push(`<button class="btn btn-ligne btn-petit" data-act="annuler" data-id="${r.id}">Annuler</button>`);
  } else if (s === 'paye') {
    b.push(`<button class="btn btn-principal btn-petit" data-act="demarrer" data-id="${r.id}">Démarrer</button>`);
    b.push(`<a class="btn btn-wa btn-petit" target="_blank" data-marque="confirmed_sent" data-id="${r.id}" href="${lienMsg('confirmation', r)}">Confirmation${r.confirmed_sent ? ' ✓' : ''}</a>`);
    b.push(`<a class="btn btn-wa btn-petit" target="_blank" data-marque="reminder_sent" data-id="${r.id}" href="${lienMsg('rappel', r)}">Rappel${r.reminder_sent ? ' ✓' : ''}</a>`);
    if (reste) b.push(`<button class="btn btn-ligne btn-petit" data-act="encaisser" data-id="${r.id}">Encaisser</button>`);
    b.push(`<button class="btn btn-ligne btn-petit" data-act="absent" data-id="${r.id}">Absent</button>`);
    b.push(`<button class="btn btn-ligne btn-petit" data-act="annuler" data-id="${r.id}">Annuler</button>`);
  } else if (s === 'en_cours') {
    b.push(`<button class="btn btn-principal btn-petit" data-act="terminer" data-id="${r.id}">Terminer</button>`);
    b.push(`<button class="btn btn-ligne btn-petit" data-act="prolonger" data-id="${r.id}">+1 h (${prix(CONFIG.prolongation.prix)})</button>`);
    b.push(`<button class="btn btn-ligne btn-petit" data-act="option" data-id="${r.id}">+ Option</button>`);
    b.push(`<button class="btn btn-ligne btn-petit" data-act="encaisser" data-id="${r.id}">Encaisser</button>`);
  } else if (s === 'termine') {
    if (reste) b.push(`<button class="btn btn-principal btn-petit" data-act="encaisser" data-id="${r.id}">Encaisser le reste</button>`);
    b.push(`<a class="btn btn-wa btn-petit" target="_blank" data-marque="review_sent" data-id="${r.id}" href="${lienMsg('merci', r)}">Merci + avis${r.review_sent ? ' ✓' : ''}</a>`);
    if (!r.cleaned_at) b.push(`<button class="btn btn-ligne btn-petit" data-act="menage" data-id="${r.id}">Ménage</button>`);
  }
  b.push(`<a class="btn btn-ligne btn-petit" target="_blank" href="${lienWhatsApp(r.phone, message('', r))}">Écrire</a>`);
  const tags = [];
  if (r.experience) tags.push(`<span class="tag v">${esc(r.experience)}</span>`);
  for (const o of r.options || []) tags.push(`<span class="tag">${esc(o.libelle)}</span>`);
  if (r.discount) tags.push(`<span class="tag">${esc(r.discount_label)} -${prix(r.discount)}</span>`);
  if (r.extension_minutes) tags.push(`<span class="tag o">Prolongée +${r.extension_minutes / 60} h</span>`);
  if (r.incident) tags.push(`<span class="tag r">Incident</span>`);
  if (CONFIG.boxes.length > 1) tags.push(`<span class="tag">${esc(nomBox(r.box))}</span>`);
  const cl = clientDe(r.phone);
  if (cl && cl.blacklisted) tags.push(`<span class="tag r">Client bloqué</span>`);
  const argent = ['annule', 'absent', 'expire'].includes(s) ? prix(r.amount) : reste ? `<span class="reste">reste ${prix(reste)}</span> sur ${prix(r.amount)}` : `<span class="solde-ok">réglé</span> ${prix(r.amount)}`;
  return `<div class="resa">
    <div class="resa-haut">
      <div><div class="quand">${date ? esc(quand(r)) : `${heure(r.start_at)} → ${heure(r.end_at)}`}</div>
        <div class="qui">${esc(r.name)} · ${r.guests} pers. · ${esc(r.phone)}</div>
        <div class="ref">${esc(r.ref)} · ${argent}${r.source === 'staff' ? ' · ajoutée par le staff' : ''}${r.notes ? ' · ' + esc(r.notes) : ''}</div>
        ${tags.length ? `<div style="margin-top:6px">${tags.join('')}</div>` : ''}</div>
      <span class="statut s-${s}">${STATUTS[s]}</span>
    </div>
    <div class="actions">${b.join('')}</div></div>`;
}

async function terminer(r) {
  const reste = resteAPayer(r);
  const d = await formulaire(`Fin de session · ${r.ref}`, `
    ${reste ? `<p class="reste">Attention : il reste ${prix(reste)} à encaisser.</p>` : ''}
    <p class="note">Ménage avant la session suivante (${CONFIG.battementMin} min) :</p>
    ${CONFIG.menage.map((m, i) => `<label class="case" style="margin:6px 0"><input type="checkbox" name="m${i}"> <span>${esc(m)}</span></label>`).join('')}
    <label class="champ" style="margin-top:12px"><span>Incident ou casse (facultatif)</span><textarea name="incident" rows="2" placeholder="Micro abîmé, boisson renversée…"></textarea></label>`, 'Terminer');
  if (!d) return;
  const faits = CONFIG.menage.filter((_, i) => d['m' + i]);
  await magasin.modifier(r.id, { status: 'termine', cleaning: faits, cleaned_at: faits.length === CONFIG.menage.length ? new Date().toISOString() : null, incident: d.incident || r.incident || '' });
  alertes.delete(r.id + 'fin');
  toast(faits.length === CONFIG.menage.length ? 'Session terminée, box prête' : 'Session terminée. Ménage incomplet : finissez-le.');
  if (reste) { await rafraichir(); const r2 = resas().find(x => x.id === r.id); if (r2) await encaisserFenetre(r2, resteAPayer(r2), 'solde', `Encaisser le reste · ${r.ref}`); }
}
async function menage(r) {
  const d = await formulaire(`Ménage · ${r.ref}`, CONFIG.menage.map((m, i) => `<label class="case" style="margin:6px 0"><input type="checkbox" name="m${i}" ${(r.cleaning || []).includes(m) ? 'checked' : ''}> <span>${esc(m)}</span></label>`).join(''), 'Enregistrer');
  if (!d) return;
  const faits = CONFIG.menage.filter((_, i) => d['m' + i]);
  await magasin.modifier(r.id, { cleaning: faits, cleaned_at: faits.length === CONFIG.menage.length ? new Date().toISOString() : null });
}

document.addEventListener('click', async e => {
  const m = e.target.closest('[data-marque]');
  if (m) { await magasin.modifier(m.dataset.id, { [m.dataset.marque]: true }); setTimeout(rafraichir, 400); return; }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const id = a.dataset.id, act = a.dataset.act;
  const r = resas().find(x => x.id === id);
  if (!r) return;
  try {
    if (act === 'acompte') {
      const autres = resas().filter(x => x.id !== id && (x.box || 'box1') === (r.box || 'box1') && estActive(x) && new Date(x.start_at).getTime() < new Date(r.end_at).getTime() + CONFIG.battementMin * MIN && new Date(x.end_at).getTime() + CONFIG.battementMin * MIN > new Date(r.start_at).getTime());
      if (autres.length && !(await demander(`Attention : ce créneau chevauche ${autres.map(x => x.ref).join(', ')}. Valider quand même ?`))) return;
      if (await encaisserFenetre(r, r.deposit || r.amount, 'acompte', `Acompte reçu · ${r.ref}`)) toast('Acompte validé. Envoyez la confirmation depuis « À faire ».');
    } else if (act === 'encaisser') {
      await encaisserFenetre(r, resteAPayer(r), r.status === 'en_cours' || r.status === 'termine' ? 'solde' : 'solde');
    } else if (act === 'prolonger') {
      if (!(await demander(`Prolonger la session de ${r.name} d'1 heure pour ${prix(CONFIG.prolongation.prix)} ? La fin passera à ${heure(new Date(r.end_at).getTime() + CONFIG.prolongation.minutes * MIN)}.`))) return;
      await magasin.prolonger(id);
      alertes.delete(id + '10'); alertes.delete(id + 'fin');
      toast('Session prolongée d\'1 h');
      await rafraichir();
      const r2 = resas().find(x => x.id === id);
      await encaisserFenetre(r2, CONFIG.prolongation.prix, 'prolongation', `Encaisser la prolongation · ${r.ref}`);
    } else if (act === 'option') {
      const d = await formulaire(`Ajouter une option · ${r.ref}`, `<label class="champ"><span>Option</span><select name="code">${CONFIG.options.map(o => `<option value="${o.code}">${esc(o.nom)} · ${prix(o.prix)}</option>`).join('')}</select></label>`, 'Ajouter');
      if (!d) return;
      await magasin.ajouterOption(id, d.code);
      const o = CONFIG.options.find(x => x.code === d.code);
      await rafraichir();
      await encaisserFenetre(resas().find(x => x.id === id), o.prix, 'option', `Encaisser l'option · ${r.ref}`);
    } else if (act === 'demarrer') {
      await magasin.modifier(id, { status: 'en_cours' });
      if (resteAPayer(r)) toast(`Pensez à encaisser le reste : ${prix(resteAPayer(r))}`);
    } else if (act === 'terminer') {
      await terminer(r);
    } else if (act === 'menage') {
      await menage(r);
    } else if (act === 'absent') {
      if (!(await demander(`Marquer ${r.name} absent(e) ? L'acompte est gardé.`))) return;
      await magasin.modifier(id, { status: 'absent' });
    } else if (act === 'annuler') {
      if (!(await demander(`Annuler la réservation ${r.ref} de ${r.name} ? Le crédit ou la carte cadeau utilisés sont rendus.`))) return;
      await magasin.modifier(id, { status: 'annule' });
    }
  } catch (err) { toast(err.message || 'Erreur'); }
  rafraichir();
});

// ---------- Aujourd'hui ----------
function vueJour() {
  const auj = jourISO(Date.now());
  const duJour = resas().filter(r => jourISO(r.start_at) === auj && r.status !== 'annule');
  $('liste-jour').innerHTML = duJour.length ? duJour.map(r => carte(r)).join('') : '<div class="vide">Aucune réservation aujourd\'hui.</div>';
  sessionCourante();
  const pj = donnees.paiements.filter(p => jourISO(p.created_at) === auj);
  $('caisse-jour').innerHTML = caisse(pj) + (pj.length ? `<details style="margin-top:8px"><summary class="note">Détail (${pj.length})</summary>${pj.sort((a, b) => b.created_at.localeCompare(a.created_at)).map(p => `<div class="caisse-l"><span>${heure(p.created_at)} · ${esc(p.ref)} · ${TYPES[p.kind] || p.kind}</span><span>${prix(p.amount)} ${MOYENS[p.method] || p.method}</span></div>`).join('')}</details>` : '');
}
function caisse(liste) {
  if (!liste.length) return '<div class="vide">Aucun encaissement.</div>';
  const som = f => liste.filter(f).reduce((s, p) => s + Number(p.amount), 0);
  return `<div class="caisse-l"><span>Wave</span><span>${prix(som(p => p.method === 'wave'))}</span></div>
    <div class="caisse-l"><span>Espèces (à avoir en caisse)</span><span>${prix(som(p => p.method === 'especes'))}</span></div>
    <div class="caisse-l tot"><span>Total</span><span>${prix(som(() => true))}</span></div>`;
}

function sessionCourante() {
  const now = Date.now();
  $('session').innerHTML = CONFIG.boxes.map(bx => sessionBox(bx, now)).join('<div style="height:12px"></div>');
}
function sessionBox(bx, now) {
  const l = resas().filter(r => (r.box || 'box1') === bx.code);
  const titreBox = CONFIG.boxes.length > 1 ? esc(bx.nom) + ' · ' : '';
  const cours = l.find(r => r.status === 'en_cours') || l.find(r => r.status === 'paye' && new Date(r.start_at) <= now && new Date(r.end_at) > now);
  const sale = l.filter(r => r.status === 'termine' && !r.cleaned_at && now - new Date(r.end_at) < 6 * HEURE).pop();
  if (!cours) {
    const proch = l.filter(r => r.status === 'paye' && new Date(r.start_at) > now).sort((a, b) => a.start_at.localeCompare(b.start_at))[0];
    return `<div class="session"><div class="note">${titreBox}${sale ? 'Ménage à faire' : 'Box libre'}</div>
      <div class="chrono" style="font-size:40px">—</div>
      <div class="qui">${proch ? `Prochaine session : ${dateLongue(proch.start_at) === dateLongue(now) ? "aujourd'hui" : dateLongue(proch.start_at)} à ${heure(proch.start_at)} · ${esc(proch.name)}` : 'Aucune session confirmée à venir.'}</div>
      ${sale ? `<div class="actions"><button class="btn btn-principal" data-act="menage" data-id="${sale.id}">Faire le ménage (${esc(sale.ref)})</button></div>` : ''}</div>`;
  }
  const reste = new Date(cours.end_at).getTime() - now;
  const abs = Math.abs(reste);
  const h = Math.floor(abs / HEURE), mn = Math.floor(abs / MIN) % 60, s = Math.floor(abs / 1000) % 60;
  const chrono = (reste < 0 ? '+' : '') + (h ? h + ':' : '') + String(mn).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  const classe = cours.status !== 'en_cours' ? '' : reste <= 0 ? 'fini' : reste <= 10 * MIN ? 'alerte' : '';
  if (cours.status === 'en_cours') {
    if (reste <= 10 * MIN && reste > 0 && !alertes.has(cours.id + '10')) { alertes.add(cours.id + '10'); bip(2); }
    if (reste <= 0 && (!alertes.has(cours.id + 'fin') || Math.floor(abs / 1000) % 30 === 0)) { alertes.add(cours.id + 'fin'); bip(3); }
  }
  const du = resteAPayer(cours);
  const texte = reste <= 0 ? 'Temps écoulé : proposez la prolongation ou coupez l\'écran et le son.' : reste <= 10 * MIN ? 'Moins de 10 minutes : prévenez les clients et proposez +1 h.' : `Fin à ${heure(cours.end_at)}`;
  return `<div class="session ${classe}">
    <div class="note">${titreBox}${cours.status === 'en_cours' ? 'Session en cours' : 'Session à démarrer'} · ${esc(cours.ref)}${cours.experience ? ' · ' + esc(cours.experience) : ''}</div>
    <div class="chrono">${chrono}</div>
    <div class="qui">${esc(cours.name)} · ${cours.guests} pers. · ${texte}</div>
    ${du ? `<div class="reste" style="margin-top:6px">Reste à encaisser : ${prix(du)}</div>` : ''}
    <div class="actions">${cours.status === 'paye'
      ? `<button class="btn btn-principal" data-act="demarrer" data-id="${cours.id}">Démarrer la session</button>`
      : `<button class="btn btn-principal" data-act="terminer" data-id="${cours.id}">Terminer</button>
         <button class="btn btn-ligne" data-act="prolonger" data-id="${cours.id}">+1 h · ${prix(CONFIG.prolongation.prix)}</button>
         <button class="btn btn-ligne" data-act="option" data-id="${cours.id}">+ Option</button>
         ${du ? `<button class="btn btn-ligne" data-act="encaisser" data-id="${cours.id}">Encaisser</button>` : ''}`}</div></div>`;
}

// ---------- Planning ----------
if (CONFIG.boxes.length > 1) {
  $('p-box').classList.remove('cache');
  $('p-box').innerHTML = CONFIG.boxes.map(b => `<option value="${b.code}">${esc(b.nom)}</option>`).join('');
  $('p-box').onchange = e => { boxPlanning = e.target.value; vuePlanning(); };
}
async function vuePlanning() {
  const base = debutJour(jourPlanning).getTime();
  $('p-titre').textContent = dateLongue(base);
  $('p-date').value = jourPlanning;
  const blocs = (await magasin.blocagesListe(base, base + JOUR + 6 * HEURE)).filter(b => (b.box || 'box1') === boxPlanning);
  const duJour = resas().filter(r => jourISO(r.start_at) === jourPlanning && (r.box || 'box1') === boxPlanning && r.status !== 'annule' && statutAffiche(r) !== 'expire');
  const debut = base + CONFIG.ouverture * HEURE, fin = base + CONFIG.fermeture * HEURE;
  const px = t => (t - debut) / (30 * MIN) * 30;
  let html = '';
  for (let t = debut; t < fin; t += 30 * MIN) html += `<div class="ligne"><span>${new Date(t).getUTCMinutes() ? '' : heure(t)}</span></div>`;
  for (const r of duJour) {
    const s = new Date(r.start_at).getTime(), e = new Date(r.end_at).getTime();
    html += `<div class="evt s-${r.status}" style="top:${px(s)}px;height:${px(e) - px(s) - 2}px" data-ouvre="${r.id}"><b>${heure(s)}–${heure(e)}</b> · ${esc(r.name)} · ${r.guests} p.<br><span style="opacity:.8">${STATUTS[statutAffiche(r)]} · ${esc(r.ref)}${r.extension_minutes ? ' · prolongée' : ''}</span></div>`;
    if (['paye', 'en_cours', 'termine', 'en_attente'].includes(r.status))
      html += `<div class="evt battement" style="top:${px(e)}px;height:${px(e + CONFIG.battementMin * MIN) - px(e) - 2}px">rangement</div>`;
  }
  for (const b of blocs) {
    const s = Math.max(new Date(b.start_at).getTime(), debut), e = Math.min(new Date(b.end_at).getTime(), fin);
    if (e <= s) continue;
    html += `<div class="evt blocage" style="top:${px(s)}px;height:${px(e) - px(s) - 2}px" data-blocage="${b.id}">Bloqué ${heure(s)}–${heure(e)} · ${esc(b.reason || '')} <u>débloquer</u></div>`;
  }
  $('planning').innerHTML = html;
  $('p-liste').innerHTML = duJour.length ? duJour.map(r => carte(r)).join('') : '<div class="vide">Aucune réservation ce jour-là.</div>';
}
$('planning').onclick = async e => {
  const b = e.target.closest('[data-blocage]');
  if (b && await demander('Débloquer ce créneau ?')) { await magasin.debloquer(b.dataset.blocage); vuePlanning(); }
};
$('p-avant').onclick = () => { jourPlanning = ajouterJours(jourPlanning, -1); vuePlanning(); };
$('p-apres').onclick = () => { jourPlanning = ajouterJours(jourPlanning, 1); vuePlanning(); };
$('p-date').onchange = e => { if (e.target.value) { jourPlanning = e.target.value; vuePlanning(); } };
$('form-blocage').onsubmit = async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  const t = hm => { const [h, m] = hm.split(':').map(Number); return debutJour(jourPlanning).getTime() + (h * 60 + m) * MIN; };
  let s = t(d.de), f = t(d.a); if (f <= s) f += JOUR;
  await magasin.bloquer({ start_at: new Date(s).toISOString(), end_at: new Date(f).toISOString(), reason: d.raison || 'Bloqué', box: boxPlanning });
  e.target.reset(); toast('Créneau bloqué'); vuePlanning();
};

// ---------- À faire ----------
function aEnvoyer() {
  const now = Date.now(), l = resas();
  const attente = l.filter(r => r.status === 'en_attente' && new Date(r.end_at) > now);
  const conf = l.filter(r => r.status === 'paye' && !r.confirmed_sent && new Date(r.start_at) > now);
  const demain = ajouterJours(jourISO(now), 1);
  const rap = l.filter(r => r.status === 'paye' && !r.reminder_sent && (jourISO(r.start_at) === demain || (jourISO(r.start_at) === jourISO(now) && new Date(r.start_at) > now)));
  const merci = l.filter(r => r.status === 'termine' && !r.review_sent && now - new Date(r.end_at) < 3 * JOUR);
  const impayes = l.filter(r => r.status === 'termine' && resteAPayer(r) > 0);
  const menages = l.filter(r => r.status === 'termine' && !r.cleaned_at && now - new Date(r.end_at) < JOUR);
  return { attente, conf, rap, merci, impayes, menages };
}
function vueEnvoyer() {
  const { attente, conf, rap, merci, impayes, menages } = aEnvoyer();
  const payer = [...attente, ...impayes];
  $('a-payer').innerHTML = payer.length ? `<div class="liste">${payer.map(r => carte(r, { date: true })).join('')}</div>` : '<div class="vide">Aucun paiement en attente.</div>';
  const ligne = (r, type, champ, libelle) => `<div class="ligne-rappel"><div><b>${libelle}</b> · ${esc(r.name)}<div class="note">${esc(quand(r))} · ${esc(r.ref)}</div></div>
    <a class="btn btn-wa btn-petit" target="_blank" data-marque="${champ}" data-id="${r.id}" href="${lienMsg(type, r)}">Envoyer</a></div>`;
  const lignes = [...conf.map(r => ligne(r, 'confirmation', 'confirmed_sent', 'Confirmation')),
                  ...rap.map(r => ligne(r, 'rappel', 'reminder_sent', 'Rappel')),
                  ...merci.map(r => ligne(r, 'merci', 'review_sent', 'Merci + avis')),
                  ...menages.map(r => `<div class="ligne-rappel"><div><b>Ménage</b> · après ${esc(r.name)}<div class="note">${esc(quand(r))}</div></div><button class="btn btn-ligne btn-petit" data-act="menage" data-id="${r.id}">Cocher</button></div>`)];
  $('a-envoyer').innerHTML = lignes.length ? lignes.join('') : '<div class="vide">Rien à faire pour le moment.</div>';
}
function badges() {
  const { attente, conf, rap, merci, impayes, menages } = aEnvoyer();
  const n = attente.filter(estActive).length + conf.length + rap.length + merci.length + impayes.length + menages.length;
  $('nb-envoyer').textContent = n; $('nb-envoyer').classList.toggle('cache', !n);
  const d = donnees.demandes.filter(x => x.statut === 'nouvelle').length;
  $('nb-demandes').textContent = d; $('nb-demandes').classList.toggle('cache', !d);
}

// ---------- Réservations ----------
$('r-statut').innerHTML += Object.entries(STATUTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
function vueResas() {
  const q = $('r-cherche').value.trim().toLowerCase(), st = $('r-statut').value, per = $('r-periode').value;
  const now = Date.now();
  let l = resas().filter(r => per === 'avenir' ? new Date(r.end_at) > now : new Date(r.end_at) <= now);
  if (st) l = l.filter(r => statutAffiche(r) === st);
  if (q) l = l.filter(r => (r.name + ' ' + r.phone + ' ' + r.ref).toLowerCase().includes(q));
  if (per === 'passe') l = [...l].reverse();
  $('r-liste').innerHTML = l.length ? l.slice(0, 150).map(r => carte(r, { date: true })).join('') : '<div class="vide">Aucune réservation.</div>';
}
['r-cherche', 'r-statut', 'r-periode'].forEach(id => $(id).oninput = vueResas);

// ---------- Ajouter ----------
$('aj-formule').innerHTML = CONFIG.formules.map(f => `<option value="${f.code}">${f.heures} h · ${prix(f.prix)}</option>`).join('');
$('aj-personnes').innerHTML = Array.from({ length: CONFIG.maxPersonnes }, (_, i) => `<option ${i + 1 === CONFIG.maxPersonnes ? 'selected' : ''}>${i + 1}</option>`).join('');
$('aj-exp').innerHTML += CONFIG.experiences.map(x => `<option>${esc(x)}</option>`).join('');
$('aj-options').innerHTML = CONFIG.options.map(o => `<label class="opt"><input type="checkbox" name="opt_${o.code}"><span class="nom">${esc(o.nom)}</span><span class="p">+ ${prix(o.prix)}</span></label>`).join('');
if (CONFIG.boxes.length > 1) { $('aj-box-champ').classList.remove('cache'); $('aj-box').innerHTML = CONFIG.boxes.map(b => `<option value="${b.code}">${esc(b.nom)}</option>`).join(''); }
function calculAjout() {
  const f = $('form-ajout'), d = Object.fromEntries(new FormData(f));
  const options = {}; CONFIG.options.forEach(o => { if (f.querySelector(`[name=opt_${o.code}]`).checked) options[o.code] = 1; });
  let start = null;
  if (d.date && d.heure) { const [h, m] = d.heure.split(':').map(Number); start = debutJour(d.date).getTime() + (h * 60 + m) * MIN; }
  const c = calculer({ formuleCode: d.formula, start, options, client: d.phone ? infoClientLocal(d.phone) : {} });
  const remise = Math.min(Number(d.remise) || 0, c.total);
  return { d, options, start, c, remise, total: c.total - remise };
}
function infoClientLocal(phone) {
  const p = tel(phone), cl = clientDe(phone);
  const mes = resas().filter(r => tel(r.phone) === p);
  return { visites: mes.filter(r => r.status === 'termine').length, dejaVenu: mes.some(r => ['paye', 'en_cours', 'termine'].includes(r.status)), credit: 0, _cl: cl };
}
function majAjout() {
  const { c, remise, total } = calculAjout();
  $('aj-total').innerHTML = `<dt>Formule</dt><dd>${prix(c.base)}</dd>${c.reduction ? `<dt>${esc(c.reduction.libelle)}</dt><dd>- ${prix(c.reduction.montant)}</dd>` : ''}${c.optionsTotal ? `<dt>Options</dt><dd>+ ${prix(c.optionsTotal)}</dd>` : ''}${remise ? `<dt>Réduction manuelle</dt><dd>- ${prix(remise)}</dd>` : ''}<dt>Total</dt><dd>${prix(total)}</dd><dt>Acompte</dt><dd>${prix(Math.min(CONFIG.acompte || total, total))}</dd>`;
}
$('form-ajout').oninput = majAjout;
$('form-ajout').onsubmit = async e => {
  e.preventDefault(); $('erreur-ajout').textContent = '';
  const { d, start: s, c, remise, total } = calculAjout();
  const f = formule(d.formula), box = d.box || CONFIG.boxes[0].code;
  const cl = clientDe(d.phone);
  if (cl && cl.blacklisted && !(await demander(`${cl.name} est marqué comme client bloqué (${cl.notes || 'sans note'}). Ajouter quand même ?`))) return;
  const occ = await magasin.occupes(s - JOUR, s + 2 * JOUR, box);
  const cr = creneaux(d.date, f.heures, occ, 0).find(x => x.debut.getTime() === s);
  if ((!cr || !cr.libre) && !(await demander('Ce créneau chevauche une autre réservation, un blocage, ou sort des horaires. Ajouter quand même ?'))) return;
  const acompte = Math.min(CONFIG.acompte || total, total);
  try {
    const r = await magasin.ajouterManuelle({ name: d.name.trim(), phone: d.phone.trim(), guests: Number(d.guests), formula: f.code, box,
      start_at: new Date(s).toISOString(), end_at: new Date(s + f.heures * HEURE).toISOString(),
      base_price: c.base, discount: (c.reduction ? c.reduction.montant : 0) + remise,
      discount_label: [c.reduction && c.reduction.libelle, remise && 'Réduction staff'].filter(Boolean).join(' + '),
      options: c.optionsLignes, amount: total, deposit: acompte, experience: d.experience || '', notes: d.notes || '', status: 'en_attente' });
    const montant = d.paiement === 'tout' ? total : d.paiement === 'acompte' ? acompte : 0;
    if (montant) await magasin.encaisser(r.id, montant, d.moyen, d.paiement === 'tout' ? 'solde' : 'acompte');
    e.target.reset(); majAjout(); toast(`Réservation ${r.ref} ajoutée`);
    await rafraichir(); montrer('envoyer');
  } catch (err) { $('erreur-ajout').textContent = err.message; }
};

// ---------- Demandes ----------
const TYPES_DM = { attente: 'Liste d\'attente', devis: 'Devis', cadeau: 'Carte cadeau' };
function msgDemande(dm) {
  const p = prenom(dm.name);
  if (dm.type === 'attente') return `Bonjour ${p}, bonne nouvelle : une place s'est libérée à la Chill Box${dm.date ? ' le ' + dateLongue(debutJour(dm.date)) : ''}. Vous pouvez réserver ici : ${siteBase()}#reserver`;
  if (dm.type === 'devis') return `Bonjour ${p}, merci pour votre demande de devis Chill Box (${dm.details}). `;
  const code = (dm.details.match(/GC-[A-Z0-9]+/) || [''])[0];
  const carte = donnees.cartes.find(c => c.code === code);
  if (carte && carte.statut === 'active') return `Bonjour ${p}, votre carte cadeau Chill Box est activée !\nCode : ${code}\nMontant : ${prix(carte.montant)}\nÀ saisir au moment de réserver sur ${siteBase()}#reserver (champ « Code promo, carte cadeau ou code parrain »). Valable 6 mois.`;
  return `Bonjour ${p}, pour activer votre carte cadeau ${code}, payez ${carte ? prix(carte.montant) : ''} par Wave avec le motif ${code}.`;
}
function vueDemandes() {
  const t = $('dm-type').value, st = $('dm-statut').value;
  let l = [...donnees.demandes].sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (t) l = l.filter(x => x.type === t);
  if (st) l = l.filter(x => x.statut === st);
  $('dm-liste').innerHTML = l.length ? l.map(dm => {
    const code = (String(dm.details).match(/GC-[A-Z0-9]+/) || [''])[0];
    const carte = code && donnees.cartes.find(c => c.code === code);
    return `<div class="resa"><div class="resa-haut"><div>
      <div class="quand"><span class="tag v">${TYPES_DM[dm.type] || dm.type}</span> ${esc(dm.name)}</div>
      <div class="qui">${esc(dm.phone)}${dm.date ? ' · pour le ' + dateLongue(debutJour(dm.date)) : ''}</div>
      <div class="avis-txt">${esc(dm.details)}</div>
      <div class="ref">reçue ${dateLongue(dm.created_at)} à ${heure(dm.created_at)}</div></div>
      <span class="statut ${dm.statut === 'nouvelle' ? 's-en_attente' : 's-termine'}">${dm.statut === 'nouvelle' ? 'À traiter' : 'Traitée'}</span></div>
      <div class="actions">
        ${carte && carte.statut !== 'active' ? `<button class="btn btn-principal btn-petit" data-carte="${carte.code}">Paiement reçu, activer la carte</button>` : ''}
        <a class="btn btn-wa btn-petit" target="_blank" href="${lienWhatsApp(dm.phone, msgDemande(dm))}">Répondre sur WhatsApp</a>
        ${dm.statut === 'nouvelle' ? `<button class="btn btn-ligne btn-petit" data-dm="${dm.id}" data-st="traitee">Marquer traitée</button>` : `<button class="btn btn-ligne btn-petit" data-dm="${dm.id}" data-st="nouvelle">Rouvrir</button>`}
      </div></div>`;
  }).join('') : '<div class="vide">Aucune demande.</div>';
}
['dm-type', 'dm-statut'].forEach(id => $(id).onchange = vueDemandes);
$('dm-liste').onclick = async e => {
  const b = e.target.closest('[data-dm]');
  if (b) { await magasin.modifierDemande(b.dataset.dm, { statut: b.dataset.st }); return rafraichir(); }
  const c = e.target.closest('[data-carte]');
  if (c) {
    const d = await formulaire(`Activer la carte ${c.dataset.carte}`, `<p class="note">Vérifiez que le paiement est arrivé, puis envoyez le code au client avec « Répondre sur WhatsApp ».</p>${choixMoyen()}`, 'Activer');
    if (!d) return;
    await magasin.activerCarte(c.dataset.carte, d.moyen); toast('Carte activée. Envoyez le code au client.'); rafraichir();
  }
};

// ---------- Clients ----------
function statsClients() {
  const m = new Map();
  for (const c of donnees.clients) m.set(c.phone, { ...c, visites: 0, depense: 0, derniere: null, absences: 0 });
  for (const r of resas()) {
    const p = tel(r.phone);
    if (!m.has(p)) m.set(p, { phone: p, name: r.name, blacklisted: false, notes: '', credit: 0, parrain_code: '', visites: 0, depense: 0, derniere: null, absences: 0 });
    const c = m.get(p);
    if (r.status === 'termine') { c.visites++; if (!c.derniere || r.start_at > c.derniere) c.derniere = r.start_at; }
    if (r.status === 'absent') c.absences++;
    c.depense += Number(r.paid_amount || 0);
  }
  return [...m.values()];
}
function vueClients() {
  const q = $('cl-cherche').value.trim().toLowerCase(), tri = $('cl-tri').value;
  let l = statsClients();
  if (q) l = l.filter(c => (c.name + ' ' + c.phone).toLowerCase().includes(q));
  if (tri === 'bloques') l = l.filter(c => c.blacklisted);
  l.sort((a, b) => tri === 'depense' ? b.depense - a.depense : tri === 'recent' ? String(b.derniere || '').localeCompare(String(a.derniere || '')) : b.visites - a.visites);
  $('cl-liste').innerHTML = l.length ? l.slice(0, 100).map(c => `<div class="resa"><div class="resa-haut"><div>
      <div class="quand">${esc(c.name)} ${c.blacklisted ? '<span class="tag r">Bloqué</span>' : ''}${c.visites >= CONFIG.fidelite.toutesLes ? '<span class="tag v">Fidèle</span>' : ''}</div>
      <div class="qui">+${esc(c.phone)} · ${c.visites} visite${c.visites > 1 ? 's' : ''} · ${prix(c.depense)} dépensés${c.absences ? ` · <span class="reste">${c.absences} absence${c.absences > 1 ? 's' : ''}</span>` : ''}</div>
      <div class="ref">${c.derniere ? 'dernière visite ' + dateLongue(c.derniere) : 'pas encore venu'}${c.parrain_code ? ' · code parrain ' + esc(c.parrain_code) : ''}${c.credit ? ' · crédit ' + prix(c.credit) : ''}</div>
      ${c.notes ? `<div class="avis-txt">📝 ${esc(c.notes)}</div>` : ''}</div></div>
      <div class="actions">
        <a class="btn btn-wa btn-petit" target="_blank" href="${lienWhatsApp(c.phone, `Bonjour ${prenom(c.name)}, `)}">Écrire</a>
        <button class="btn btn-ligne btn-petit" data-cl="${esc(c.phone)}" data-a="fiche">Modifier</button>
        <button class="btn btn-ligne btn-petit" data-cl="${esc(c.phone)}" data-a="bloquer">${c.blacklisted ? 'Débloquer' : 'Bloquer'}</button>
      </div></div>`).join('') : '<div class="vide">Aucun client.</div>';
}
['cl-cherche', 'cl-tri'].forEach(id => $(id).oninput = vueClients);
$('cl-liste').onclick = async e => {
  const b = e.target.closest('[data-cl]'); if (!b) return;
  const c = statsClients().find(x => x.phone === b.dataset.cl);
  if (b.dataset.a === 'bloquer') {
    if (!c.blacklisted && !(await demander(`Bloquer ${c.name} ? Il ne pourra plus réserver en ligne.`))) return;
    await magasin.modifierClient(c.phone, { blacklisted: !c.blacklisted });
  } else {
    const d = await formulaire(`Client · ${c.name}`, `
      <label class="champ"><span>Note interne</span><textarea name="notes" rows="2">${esc(c.notes || '')}</textarea></label>
      <label class="champ"><span>Crédit (F), déduit à sa prochaine réservation</span><input name="credit" type="number" min="0" step="500" value="${c.credit || 0}"></label>`, 'Enregistrer');
    if (!d) return;
    await magasin.modifierClient(c.phone, { notes: d.notes, credit: Number(d.credit) || 0 });
  }
  rafraichir();
};

// ---------- Codes et cartes ----------
function vueCodes() {
  $('co-liste').innerHTML = donnees.codes.length ? donnees.codes.map(c => {
    const us = resas().filter(r => r.promo_code === c.code && !['annule', 'expire'].includes(statutAffiche(r)));
    const ca = us.reduce((s, r) => s + Number(r.paid_amount || 0), 0), remises = us.reduce((s, r) => s + Number(r.discount || 0), 0);
    return `<div class="resa"><div class="resa-haut"><div>
      <div class="quand">${esc(c.code)} · ${c.pourcent ? '-' + c.pourcent + ' %' : '-' + prix(c.montant)}${c.creuses_seulement ? ' <span class="tag">heures creuses</span>' : ''}</div>
      <div class="qui">${us.length} utilisation${us.length > 1 ? 's' : ''}${c.max_utilisations ? ' / ' + c.max_utilisations : ''} · ${prix(ca)} encaissés · ${prix(remises)} de remises</div>
      <div class="ref">${esc(c.note || '')}${c.expire_le ? ' · expire le ' + dateLongue(debutJour(c.expire_le)) : ''}</div></div>
      <span class="statut ${c.actif ? 's-paye' : 's-annule'}">${c.actif ? 'Actif' : 'Désactivé'}</span></div>
      <div class="actions"><button class="btn btn-ligne btn-petit" data-code="${esc(c.code)}">${c.actif ? 'Désactiver' : 'Réactiver'}</button></div></div>`;
  }).join('') : '<div class="vide">Aucun code.</div>';
  const cartes = [...donnees.cartes].sort((a, b) => b.created_at.localeCompare(a.created_at));
  $('ca-liste').innerHTML = cartes.length ? cartes.map(c => `<div class="resa"><div class="resa-haut"><div>
      <div class="quand">${esc(c.code)} · ${prix(c.montant)}</div>
      <div class="qui">Achetée par ${esc(c.acheteur)} (${esc(c.phone)})${c.beneficiaire ? ' pour ' + esc(c.beneficiaire) : ''}</div>
      <div class="ref">solde ${prix(c.solde)} · ${dateLongue(c.created_at)}</div></div>
      <span class="statut ${c.statut === 'active' ? (c.solde > 0 ? 's-paye' : 's-termine') : 's-en_attente'}">${c.statut === 'active' ? (c.solde > 0 ? 'Active' : 'Utilisée') : 'Attente paiement'}</span></div>
      ${c.statut !== 'active' ? `<div class="actions"><button class="btn btn-principal btn-petit" data-carte2="${esc(c.code)}">Paiement reçu, activer</button></div>` : ''}</div>`).join('') : '<div class="vide">Aucune carte cadeau.</div>';
}
$('co-liste').onclick = async e => {
  const b = e.target.closest('[data-code]'); if (!b) return;
  const c = donnees.codes.find(x => x.code === b.dataset.code);
  await magasin.modifierCode(c.code, { actif: !c.actif }); rafraichir();
};
$('ca-liste').onclick = async e => {
  const b = e.target.closest('[data-carte2]'); if (!b) return;
  const d = await formulaire(`Activer la carte ${b.dataset.carte2}`, choixMoyen(), 'Activer');
  if (!d) return;
  await magasin.activerCarte(b.dataset.carte2, d.moyen); toast('Carte activée. Envoyez le code depuis l\'onglet Demandes.'); rafraichir();
};
$('form-code').onsubmit = async e => {
  e.preventDefault(); $('erreur-code').textContent = '';
  const d = Object.fromEntries(new FormData(e.target));
  const c = { code: d.code.trim().toUpperCase(), pourcent: Number(d.pourcent) || 0, montant: Number(d.montant) || 0, creuses_seulement: !!d.creuses, actif: true,
    max_utilisations: Number(d.max) || null, expire_le: d.expire || null, note: d.note || '' };
  if (!c.pourcent && !c.montant) { $('erreur-code').textContent = 'Indiquez une réduction en % ou en F.'; return; }
  if (c.pourcent && c.montant) c.montant = 0;
  try { await magasin.creerCode(c); e.target.reset(); toast(`Code ${c.code} créé`); rafraichir(); }
  catch (err) { $('erreur-code').textContent = /existe|duplicate/i.test(err.message) ? 'Ce code existe déjà.' : err.message; }
};

// ---------- Avis ----------
function vueAvis() {
  const l = resas().filter(r => r.rating).sort((a, b) => b.start_at.localeCompare(a.start_at));
  const moy = l.length ? l.reduce((s, r) => s + r.rating, 0) / l.length : 0;
  $('av-resume').innerHTML = [['Note moyenne', l.length ? moy.toFixed(1).replace('.', ',') + ' / 5' : '—'], ['Avis reçus', l.length], ['Publiés sur le site', l.filter(r => r.review_public).length],
    ['Demandes d\'avis envoyées', resas().filter(r => r.review_sent).length]].map(([a, b]) => `<div class="chiffre"><div class="l">${a}</div><div class="v">${b}</div></div>`).join('');
  $('av-liste').innerHTML = l.length ? l.map(r => `<div class="resa"><div class="resa-haut"><div>
    <div class="quand" style="color:#FFC53D">${'★'.repeat(r.rating)}<span style="color:#3A3550">${'★'.repeat(5 - r.rating)}</span></div>
    <div class="qui">${esc(r.name)} · ${esc(quand(r))}</div>
    ${r.review ? `<div class="avis-txt">« ${esc(r.review)} »</div>` : '<div class="note">Note sans commentaire</div>'}</div>
    <label class="case" style="margin:0;white-space:nowrap"><input type="checkbox" data-pub="${r.id}" ${r.review_public ? 'checked' : ''} ${r.review ? '' : 'disabled'}> <span>Publier</span></label></div></div>`).join('') : '<div class="vide">Pas encore d\'avis. Envoyez « Merci + avis » après chaque session.</div>';
}
$('av-liste').onchange = async e => { const c = e.target.closest('[data-pub]'); if (c) { await magasin.modifier(c.dataset.pub, { review_public: c.checked }); toast(c.checked ? 'Avis publié sur le site' : 'Avis retiré du site'); rafraichir(); } };

// ---------- Chiffres ----------
function periode() {
  const now = Date.now(), per = $('c-periode').value, d = new Date(now);
  let fin = debutJour(jourISO(now)).getTime() + JOUR, debut;
  if (per === 'mois') debut = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  else if (per === 'moisp') { debut = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1); fin = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
  else debut = fin - Number(per) * JOUR;
  return { debut, fin, jours: Math.round((fin - debut) / JOUR) };
}
const barres = (paires, fmt = v => v) => { const max = Math.max(1, ...paires.map(p => p[1])); return paires.length ? paires.map(([n, v]) => `<div class="barre"><span class="n">${esc(n)}</span><span class="b" style="width:${v / max * 100}%;min-width:${v ? 4 : 0}px"></span><span class="v">${fmt(v)}</span></div>`).join('') : '<div class="vide">Pas de données.</div>'; };
function compter(liste, cle) { const m = {}; for (const x of liste) { const k = cle(x) || 'Non renseigné'; m[k] = (m[k] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]); }
let paiementsPeriode = [];
function vueChiffres() {
  const { debut, fin, jours } = periode();
  const dans = t => { const s = new Date(t).getTime(); return s >= debut && s < fin; };
  const l = resas().filter(r => dans(r.start_at));
  const ok = l.filter(r => ['paye', 'en_cours', 'termine'].includes(r.status));
  const pay = donnees.paiements.filter(p => dans(p.created_at));
  paiementsPeriode = pay;
  const encaisse = pay.reduce((s, p) => s + Number(p.amount), 0);
  const reserve = ok.reduce((s, r) => s + Number(r.amount), 0);
  const heures = ok.reduce((s, r) => s + (new Date(r.end_at) - new Date(r.start_at)) / HEURE, 0);
  const ouvert = jours * (CONFIG.fermeture - CONFIG.ouverture) * CONFIG.boxes.length;
  const abs = l.filter(r => r.status === 'absent').length, ann = l.filter(r => r.status === 'annule').length;
  const notes = l.filter(r => r.rating);
  const ext = ok.reduce((s, r) => s + Number(r.extension_amount || 0), 0), nbExt = ok.filter(r => r.extension_minutes).length;
  const opts = ok.reduce((s, r) => s + (r.options || []).reduce((a, o) => a + Number(o.montant), 0), 0);
  const remises = ok.reduce((s, r) => s + Number(r.discount || 0), 0);
  const nonPaye = ok.filter(r => r.status === 'termine').reduce((s, r) => s + resteAPayer(r), 0);
  $('chiffres').innerHTML = [
    ['Encaissé', prix(encaisse)], ['Chiffre d\'affaires réservé', prix(reserve)], ['Sessions', ok.length], ['Panier moyen', prix(ok.length ? Math.round(reserve / ok.length) : 0)],
    ['Taux d\'occupation', Math.round(heures / ouvert * 100) + ' %'], ['Prolongations', `${nbExt} · ${prix(ext)}`], ['Options vendues', prix(opts)], ['Réductions accordées', prix(remises)],
    ['Absents / annulés', `${abs} / ${ann}`], ['Note moyenne', notes.length ? (notes.reduce((s, r) => s + r.rating, 0) / notes.length).toFixed(1).replace('.', ',') + ' / 5' : '—'],
    ['Reste impayé (terminées)', prix(nonPaye)], ['Nouveaux clients', new Set(ok.filter(r => !resas().some(x => tel(x.phone) === tel(r.phone) && x.start_at < r.start_at && x.status === 'termine')).map(r => tel(r.phone))).size],
  ].map(([lib, v]) => `<div class="chiffre"><div class="l">${lib}</div><div class="v">${v}</div></div>`).join('');
  $('c-caisse').innerHTML = caisse(pay) + '<div style="height:10px"></div>' + barres(Object.entries(TYPES).map(([k, v]) => [v, pay.filter(p => p.kind === k).reduce((s, p) => s + Number(p.amount), 0)]).filter(x => x[1]), prix);
  // carte de chaleur jour de semaine × heure
  const J = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], grille = {};
  for (const r of ok) for (let t = new Date(r.start_at).getTime(); t < new Date(r.end_at).getTime(); t += HEURE) {
    const d = new Date(t), k = ((d.getUTCDay() + 6) % 7) + '-' + d.getUTCHours(); grille[k] = (grille[k] || 0) + 1;
  }
  const max = Math.max(1, ...Object.values(grille));
  let hm = '<div></div>' + J.map(j => `<div class="t">${j}</div>`).join('');
  for (let h = CONFIG.ouverture; h < CONFIG.fermeture; h++) {
    hm += `<div class="hh">${h}h</div>` + J.map((_, i) => { const v = grille[i + '-' + h] || 0; return `<div class="c" style="opacity:${v ? .15 + .85 * v / max : .05}" title="${J[i]} ${h}h : ${v}"></div>`; }).join('');
  }
  $('c-heatmap').innerHTML = `<div class="heatmap">${hm}</div><p class="note">Plus c'est foncé, plus la box est occupée. Idéal pour régler les heures creuses.</p>`;
  $('c-exp').innerHTML = barres(compter(ok, r => r.experience));
  $('c-sources').innerHTML = barres(compter(l.filter(r => r.source !== 'staff'), r => r.heard_from));
  $('c-codes').innerHTML = barres(compter(ok.filter(r => r.promo_code || r.referral_code || r.gift_code), r => r.promo_code || (r.referral_code ? 'Parrainage' : 'Carte cadeau')));
  const parJour = [];
  for (let t = fin - JOUR; t >= debut; t -= JOUR) {
    const iso = jourISO(t);
    parJour.push([dateLongue(debutJour(iso)).replace(/ \S+$/, ''), pay.filter(p => jourISO(p.created_at) === iso).reduce((s, p) => s + Number(p.amount), 0)]);
  }
  $('c-jours').innerHTML = barres(parJour, v => v ? prix(v) : '—');
}
$('c-periode').onchange = vueChiffres;
function csv() {
  const l = [['date', 'heure', 'reference', 'type', 'moyen', 'montant']].concat(paiementsPeriode.sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(p => [jourISO(p.created_at), heure(p.created_at), p.ref, TYPES[p.kind] || p.kind, MOYENS[p.method] || p.method, p.amount]));
  return l.map(x => x.join(';')).join('\n');
}
$('c-csv').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv()], { type: 'text/csv' }));
  a.download = `chillbox-paiements-${jourISO(Date.now())}.csv`; document.body.appendChild(a); a.click(); a.remove();
};
$('c-copier').onclick = async () => {
  try { await navigator.clipboard.writeText(csv().replace(/;/g, '\t')); toast('Copié : collez dans Excel ou Google Sheets'); }
  catch { toast('Copie impossible sur ce navigateur : utilisez le téléchargement'); }
};

// ---------- navigation ----------
function montrer(v) {
  if (role === 'staff' && ['clients', 'codes', 'avis', 'chiffres'].includes(v)) v = 'jour';
  vue = v;
  document.querySelectorAll('.onglet').forEach(o => o.classList.toggle('actif', o.dataset.v === v));
  document.querySelectorAll('[data-vue]').forEach(s => s.classList.toggle('cache', s.dataset.vue !== v));
  dessiner();
}
$('onglets').onclick = e => { const o = e.target.closest('.onglet'); if (o) montrer(o.dataset.v); };
document.addEventListener('click', e => {
  const o = e.target.closest('[data-ouvre]');
  if (o) { const r = resas().find(x => x.id === o.dataset.ouvre); if (r) { $('r-cherche').value = r.ref; $('r-statut').value = ''; $('r-periode').value = new Date(r.end_at) > Date.now() ? 'avenir' : 'passe'; montrer('resas'); } }
});

function dessiner() {
  badges();
  ({ jour: vueJour, planning: vuePlanning, envoyer: vueEnvoyer, resas: vueResas, ajouter: majAjout, demandes: vueDemandes, clients: vueClients, codes: vueCodes, avis: vueAvis, chiffres: vueChiffres })[vue]();
}
async function rafraichir() {
  const now = Date.now();
  if (document.querySelector('.modal')) return; // ne pas redessiner sous une fenêtre ouverte
  try { donnees = await magasin.tout(now - 62 * JOUR, now + (CONFIG.joursOuverts + 2) * JOUR); }
  catch (err) { toast('Connexion impossible : ' + err.message); return; }
  dessiner();
}

// ---------- connexion ----------
async function entrer(r) {
  role = r; document.body.dataset.role = r;
  $('ecran-connexion').classList.add('cache'); $('appli').classList.remove('cache');
  $('appli').querySelector('.titre').textContent = r === 'staff' ? 'Chill Box · Staff' : 'Chill Box · Gérant';
  await rafraichir();
  setInterval(rafraichir, 20000);
  setInterval(() => { if (vue === 'jour' && !document.querySelector('.modal')) sessionCourante(); }, 1000);
}
$('form-connexion').onsubmit = async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  try { const r = await magasin.connexion(d.email, d.mdp); try { audio = audio || new AudioContext(); } catch { /* ignoré */ } entrer(r); }
  catch (err) { $('erreur-connexion').textContent = magasin.demo ? 'Code incorrect (démo : 1234 gérant, 0000 staff).' : (err.message === 'Compte non autorisé.' ? err.message : 'E-mail ou mot de passe incorrect.'); }
};
$('sortir').onclick = async () => { await magasin.deconnexion(); location.reload(); };
$('reset').onclick = async e => { e.preventDefault(); await magasin.reinitialiser(); rafraichir(); toast('Exemples remis'); };

(async () => {
  magasin = await ouvrirMagasin();
  if (magasin.demo) {
    $('bandeau-demo').classList.remove('cache');
    $('champ-email').classList.add('cache'); $('lib-mdp').textContent = 'Code';
  }
  const r = await magasin.connecte();
  if (r) entrer(r); else $('ecran-connexion').classList.remove('cache');
})();
