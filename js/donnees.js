// Accès aux données : Supabase (gratuit) si configuré, sinon mode démo dans le navigateur.
import { CONFIG } from './config.js';
import { estActive, creneaux, HEURE, MIN, JOUR, jourISO, debutJour, numeroInternational } from './temps.js';
import { calculer, formuleDe } from './tarifs.js';

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function nouveauCode(prefixe, n = 5) {
  let s = prefixe;
  for (let i = 0; i < n; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
  return s;
}
export const nouvelleRef = () => nouveauCode('CB-');
export const formule = formuleDe;
export const tel = t => numeroInternational(t);
export const resteAPayer = r => Math.max(0, (r.amount || 0) - (r.paid_amount || 0));

export class ErreurCreneau extends Error {}
export class ErreurClient extends Error {}

const AVIS_DEMO = ['Super soirée, le son est top et la clim parfaite !', 'On a fêté l\'anniversaire de ma sœur, la déco était magnifique.', 'Le match sur grand écran entre potes, rien à dire. On revient samedi.',
  'Karaoké jusqu\'à minuit, on a perdu nos voix mais quelle ambiance !', 'Parfait pour un film à deux, au calme et au frais.', 'Accueil sympa, box propre, réservation facile avec Wave.', 'Les micros sont bons et le choix de chansons est énorme.'];

const SETTINGS_KEYS = ['formules', 'options', 'acompte', 'heuresCreuses', 'fidelite', 'parrainage', 'prolongation', 'boxes', 'ouverture', 'fermeture', 'battementMin', 'blocageMin', 'delaiMinMin', 'joursOuverts', 'maxPersonnes'];

// ======================= MODE DÉMO =======================
class MagasinDemo {
  constructor() { this.demo = true; this.cle = 'chillbox-demo-v2'; this.charger(); }
  charger() {
    let brut = null;
    try { brut = localStorage.getItem(this.cle); } catch { brut = this.memoire || null; }
    if (brut) { Object.assign(this, { d: JSON.parse(brut) }); return; }
    this.d = { resas: [], blocages: [], clients: {}, codes: [], cartes: [], demandes: [], paiements: [] };
    this.exemples();
    this.sauver();
  }
  sauver() {
    const t = JSON.stringify(this.d);
    this.memoire = t;
    try { localStorage.setItem(this.cle, t); } catch { /* navigateur sans stockage */ }
  }
  // ---------- exemples ----------
  exemples() {
    const d = this.d, maintenant = Date.now();
    const auj = jourISO(maintenant), demain = jourISO(maintenant + JOUR);
    const h = (iso, hh) => debutJour(iso).getTime() + hh * HEURE;
    const hc = new Date(maintenant).getUTCHours() + new Date(maintenant).getUTCMinutes() / 60;
    d.codes = [
      { code: 'BIENVENUE', pourcent: 10, montant: 0, creuses_seulement: false, actif: true, note: 'Lancement' },
      { code: 'ANNIV', pourcent: 0, montant: 5000, creuses_seulement: false, actif: true, note: 'Anniversaires' },
      { code: 'AMA15', pourcent: 15, montant: 0, creuses_seulement: false, actif: true, note: 'Influenceuse Ama' },
    ];
    const noms = ['Aïcha Koné', 'Yann Kouassi', 'Mariam Touré', 'Serge Bamba', 'Fatou Diallo', 'Kevin Yao', 'Grace N\'Guessan', 'Ibrahim Cissé', 'Awa Ouattara', 'Junior Kacou'];
    const sources = CONFIG.sources, exps = CONFIG.experiences;
    const ajout = (o) => {
      const f = formuleDe(o.formula);
      const s = o.start;
      const prixInfo = calculer({ formuleCode: o.formula, start: s, options: o.opts || {}, client: { visites: 0 }, code: o.code ? { type: 'promo', ...d.codes.find(c => c.code === o.code) } : null });
      const r = {
        id: crypto.randomUUID(), ref: nouvelleRef(), box: 'box1', name: o.name, phone: o.phone, guests: o.guests || 4,
        formula: o.formula, start_at: new Date(s).toISOString(), end_at: new Date(s + f.heures * HEURE + (o.ext || 0) * MIN).toISOString(),
        base_price: f.prix, discount: prixInfo.reduction ? prixInfo.reduction.montant : 0, discount_label: prixInfo.reduction ? prixInfo.reduction.libelle : '',
        promo_code: o.code || '', options: prixInfo.optionsLignes, credit_used: 0, gift_used: 0, gift_code: '',
        amount: prixInfo.total + (o.ext ? CONFIG.prolongation.prix : 0), deposit: prixInfo.acompte, paid_amount: 0,
        extension_minutes: o.ext || 0, extension_amount: o.ext ? CONFIG.prolongation.prix : 0,
        status: o.status, source: 'web', heard_from: o.src || sources[0], experience: o.exp || exps[0], notes: '',
        confirmed_sent: o.status !== 'en_attente', reminder_sent: false, review_sent: false,
        rating: o.note || null, review: o.avis || '', review_public: !!o.publier, cleaned_at: o.status === 'termine' ? new Date(s + 3 * HEURE).toISOString() : null,
        cleaning: [], incident: '', referral_code: '', referral_rewarded: false,
        created_at: new Date(o.recent ? maintenant - 5 * MIN : s - 2 * JOUR).toISOString(), paid_at: null,
      };
      d.resas.push(r);
      if (o.status !== 'en_attente') {
        const paye = o.status === 'termine' ? r.amount : r.deposit;
        this.payer(r, paye, 'wave', o.status === 'termine' ? 'solde' : 'acompte', new Date(s - JOUR).toISOString(), false);
      }
      return r;
    };
    // historique : 3 semaines de sessions terminées
    let k = 0;
    for (let j = 21; j >= 1; j--) {
      const iso = jourISO(maintenant - j * JOUR);
      const dow = new Date(debutJour(iso)).getUTCDay();
      const n = dow === 5 || dow === 6 ? 3 : dow === 0 ? 2 : (j % 2 ? 1 : 2);
      const heuresJ = [15, 18.5, 21];
      for (let i = 0; i < n; i++) {
        const nom = noms[k % noms.length]; k++;
        const code = k % 7 === 0 ? 'AMA15' : k % 11 === 0 ? 'BIENVENUE' : null;
        ajout({ name: nom, phone: '07070000' + String(noms.indexOf(nom)).padStart(2, '0'), formula: (k % 3 === 0) ? '3h' : '2h',
          start: h(iso, heuresJ[i]), status: k % 13 === 0 ? 'absent' : 'termine', exp: exps[k % 3], src: sources[k % sources.length], code,
          opts: k % 5 === 0 ? { snacks: 1 } : k % 9 === 0 ? { anniv: 1 } : {}, ext: k % 6 === 0 && (k % 3 === 0) ? 60 : 0,
          note: k % 4 === 0 ? 5 : k % 4 === 1 ? 4 : null,
          avis: k % 4 < 2 ? AVIS_DEMO[k % AVIS_DEMO.length] : '', publier: k % 4 < 2 && k % 3 !== 2 });
      }
    }
    // aujourd'hui et demain
    let prochain = h(auj, 21);
    if (hc >= CONFIG.ouverture + 0.5 && hc < CONFIG.fermeture - 1) {
      const debut = Math.floor((maintenant - 50 * MIN) / (30 * MIN)) * 30 * MIN;
      ajout({ name: 'Serge Bamba', phone: '0707000003', guests: 6, formula: '2h', start: debut, status: 'en_cours', exp: 'Jeu' });
      prochain = Math.max(prochain, debut + 2 * HEURE + 30 * MIN);
    }
    if (prochain + 2 * HEURE <= h(auj, CONFIG.fermeture)) ajout({ name: 'Mariam Touré', phone: '0707000002', guests: 6, formula: '2h', start: prochain, status: 'paye', opts: { anniv: 1 } });
    ajout({ name: 'Aïcha Koné', phone: '0707000000', guests: 5, formula: '3h', start: h(demain, 19), status: 'paye', exp: 'Karaoké' });
    ajout({ name: 'Yann Kouassi', phone: '0707000001', guests: 4, formula: '2h', start: h(demain, 15), status: 'en_attente', recent: true, exp: 'Cinéma' });
    // clients
    for (const r of d.resas) {
      const p = tel(r.phone);
      d.clients[p] = d.clients[p] || { phone: p, name: r.name, blacklisted: false, notes: '', parrain_code: nouveauCode('P-'), credit: 0 };
    }
    d.clients[tel('0707000005')].credit = 5000;
    d.clients[tel('0707000008')].blacklisted = true;
    d.clients[tel('0707000008')].notes = 'Absent 2 fois sans prévenir';
    d.cartes.push({ code: 'GC-7KD2M', montant: 40000, solde: 40000, statut: 'active', acheteur: 'Fatou Diallo', phone: '0707000004', beneficiaire: 'Sa sœur Mariam', created_at: new Date(maintenant - 3 * JOUR).toISOString() });
    d.demandes.push({ id: crypto.randomUUID(), type: 'devis', name: 'Société Orange Events', phone: '0505111111', details: 'Afterwork 12 personnes, vendredi soir, 2 sessions de suite', date: jourISO(maintenant + 5 * JOUR), statut: 'nouvelle', created_at: new Date(maintenant - 2 * HEURE).toISOString() });
    d.demandes.push({ id: crypto.randomUUID(), type: 'attente', name: 'Paul Aka', phone: '0101222222', details: 'Formule 3h', formula: '3h', date: demain, statut: 'nouvelle', created_at: new Date(maintenant - HEURE).toISOString() });
  }
  payer(r, montant, moyen, type, quand, sauver = true) {
    if (!montant) return;
    this.d.paiements.push({ id: crypto.randomUUID(), booking_id: r ? r.id : null, ref: r ? r.ref : '', amount: montant, method: moyen, kind: type, created_at: quand || new Date().toISOString() });
    if (r) {
      r.paid_amount = (r.paid_amount || 0) + montant;
      if (r.status === 'en_attente' && r.paid_amount >= (r.deposit || 0)) { r.status = 'paye'; r.paid_at = quand || new Date().toISOString(); }
    }
    if (sauver) this.sauver();
  }
  infoClientSync(phone) {
    const p = tel(phone);
    const c = this.d.clients[p];
    const mes = this.d.resas.filter(r => tel(r.phone) === p);
    return { visites: mes.filter(r => r.status === 'termine').length, dejaVenu: mes.some(r => ['paye', 'en_cours', 'termine'].includes(r.status)),
      credit: c ? c.credit : 0, bloque: c ? c.blacklisted : false, parrain_code: c ? c.parrain_code : null };
  }
  // ---------- public ----------
  async reglages() { return null; }
  async occupes(de, a, box = 'box1') {
    this.charger();
    const t0 = new Date(de).getTime(), t1 = new Date(a).getTime();
    const dedans = o => new Date(o.end_at).getTime() > t0 && new Date(o.start_at).getTime() < t1;
    return [...this.d.resas.filter(r => (r.box || 'box1') === box && estActive(r) && dedans(r)).map(r => ({ start_at: r.start_at, end_at: r.end_at })),
            ...this.d.blocages.filter(b => (b.box || 'box1') === box && dedans(b)).map(b => ({ start_at: b.start_at, end_at: b.end_at }))];
  }
  async infoClient(phone) { this.charger(); const i = this.infoClientSync(phone); delete i.bloque; return i; }
  async resoudreCode(code, phone) {
    this.charger();
    const c = String(code || '').trim().toUpperCase(); if (!c) return null;
    const promo = this.d.codes.find(x => x.code === c);
    if (promo) {
      if (!promo.actif) throw new ErreurClient('Ce code n\'est plus actif.');
      if (promo.expire_le && new Date(promo.expire_le) < new Date()) throw new ErreurClient('Ce code a expiré.');
      if (promo.max_utilisations && this.d.resas.filter(r => r.promo_code === c && r.status !== 'annule').length >= promo.max_utilisations) throw new ErreurClient('Ce code a atteint son nombre maximum d\'utilisations.');
      return { type: 'promo', code: c, pourcent: promo.pourcent, montant: promo.montant, creusesSeulement: promo.creuses_seulement };
    }
    const carte = this.d.cartes.find(x => x.code === c);
    if (carte) {
      if (carte.statut !== 'active' || carte.solde <= 0) throw new ErreurClient('Cette carte cadeau n\'est pas active ou est épuisée.');
      return { type: 'cadeau', code: c, solde: carte.solde };
    }
    const parrain = Object.values(this.d.clients).find(x => x.parrain_code === c);
    if (parrain) {
      if (phone && tel(phone) === parrain.phone) throw new ErreurClient('Vous ne pouvez pas utiliser votre propre code.');
      return { type: 'parrain', code: c };
    }
    throw new ErreurClient('Code inconnu.');
  }
  async devis(p) {
    this.charger();
    let code = null, erreurCode = null;
    try { code = await this.resoudreCode(p.code, p.phone); } catch (e) { erreurCode = e.message; }
    const client = p.phone ? this.infoClientSync(p.phone) : {};
    const res = calculer({ formuleCode: p.formula, start: p.start, options: p.options, client, code });
    return { ...res, codeRefuse: erreurCode || res.codeRefuse };
  }
  async reserver(p) {
    this.charger();
    const f = formuleDe(p.formula);
    const s = new Date(p.start).getTime(), box = p.box || 'box1';
    const occ = await this.occupes(s - JOUR, s + 2 * JOUR, box);
    const libre = creneaux(jourISO(s), f.heures, occ).find(c => c.debut.getTime() === s);
    if (!libre || !libre.libre) throw new ErreurCreneau('Ce créneau vient d\'être pris. Choisissez-en un autre.');
    const info = this.infoClientSync(p.phone);
    if (info.bloque) throw new ErreurClient('Nous ne pouvons pas prendre votre réservation en ligne. Écrivez-nous sur WhatsApp.');
    const enAttente = this.d.resas.filter(r => tel(r.phone) === tel(p.phone) && r.status === 'en_attente' && estActive(r)).length;
    if (enAttente >= 2) throw new ErreurClient('Vous avez déjà des réservations en attente de paiement. Payez-les ou écrivez-nous sur WhatsApp.');
    let code = null;
    if (p.code) code = await this.resoudreCode(p.code, p.phone);
    const prixInfo = calculer({ formuleCode: p.formula, start: s, options: p.options, client: info, code });
    if (prixInfo.codeRefuse) throw new ErreurClient(prixInfo.codeRefuse);
    const pTel = tel(p.phone);
    const cl = this.d.clients[pTel] = this.d.clients[pTel] || { phone: pTel, name: p.name.trim(), blacklisted: false, notes: '', parrain_code: nouveauCode('P-'), credit: 0 };
    cl.name = p.name.trim();
    cl.credit -= prixInfo.credit;
    if (code && code.type === 'cadeau' && prixInfo.cadeau) this.d.cartes.find(c => c.code === code.code).solde -= prixInfo.cadeau;
    const r = { id: crypto.randomUUID(), ref: nouvelleRef(), box, name: p.name.trim(), phone: p.phone.trim(), guests: Number(p.guests),
      formula: f.code, start_at: new Date(s).toISOString(), end_at: new Date(s + f.heures * HEURE).toISOString(),
      base_price: prixInfo.base, discount: prixInfo.reduction ? prixInfo.reduction.montant : 0, discount_label: prixInfo.reduction ? prixInfo.reduction.libelle : '',
      promo_code: code && code.type === 'promo' ? code.code : '', referral_code: code && code.type === 'parrain' ? code.code : '',
      options: prixInfo.optionsLignes, credit_used: prixInfo.credit, gift_used: prixInfo.cadeau, gift_code: code && code.type === 'cadeau' ? code.code : '',
      amount: prixInfo.total, deposit: prixInfo.acompte, paid_amount: 0, extension_minutes: 0, extension_amount: 0,
      status: prixInfo.total <= 0 ? 'paye' : 'en_attente', source: 'web', heard_from: p.source || '', experience: p.experience || '', notes: '',
      confirmed_sent: false, reminder_sent: false, review_sent: false, rating: null, review: '', review_public: false,
      cleaned_at: null, cleaning: [], incident: '', referral_rewarded: false, created_at: new Date().toISOString(), paid_at: null };
    this.d.resas.push(r); this.sauver();
    return { ref: r.ref, start_at: r.start_at, end_at: r.end_at, total: r.amount, acompte: r.deposit, reste: r.amount - r.deposit, status: r.status, parrain_code: cl.parrain_code, details: prixInfo };
  }
  async demande(p) {
    this.charger();
    const dm = { id: crypto.randomUUID(), type: p.type, name: p.name, phone: p.phone, details: p.details || '', date: p.date || null, formula: p.formula || null, statut: 'nouvelle', created_at: new Date().toISOString() };
    let res = { ok: true };
    if (p.type === 'cadeau') {
      const c = { code: nouveauCode('GC-'), montant: Number(p.montant), solde: 0, statut: 'en_attente', acheteur: p.name, phone: p.phone, beneficiaire: p.beneficiaire || '', created_at: dm.created_at };
      this.d.cartes.push(c); dm.details = `Carte cadeau ${c.code} de ${p.montant} F pour ${p.beneficiaire || '—'}`; res = { code: c.code, montant: c.montant };
    }
    this.d.demandes.push(dm); this.sauver();
    return res;
  }
  async avisPublics() {
    this.charger();
    return this.d.resas.filter(r => r.review_public && r.rating).sort((a, b) => b.start_at.localeCompare(a.start_at)).slice(0, 6)
      .map(r => ({ prenom: r.name.split(' ')[0], note: r.rating, texte: r.review, date: r.start_at }));
  }
  async laisserAvis(ref, phone, note, texte) {
    this.charger();
    const r = this.d.resas.find(x => x.ref === String(ref).toUpperCase().trim());
    if (!r || r.status !== 'termine' || tel(r.phone).slice(-4) !== tel(phone).slice(-4)) throw new ErreurClient('Réservation introuvable ou pas encore terminée : vérifiez le numéro et votre téléphone.');
    r.rating = Number(note); r.review = texte; this.sauver();
  }
  // ---------- back-office ----------
  async connecte() { try { return sessionStorage.getItem('chillbox-demo-role'); } catch { return this.roleMem || null; } }
  async connexion(_email, code) {
    const role = String(code) === String(CONFIG.codeDemoGerant) ? 'gerant' : String(code) === String(CONFIG.codeDemoStaff) ? 'staff' : null;
    if (!role) throw new Error('Code incorrect.');
    this.roleMem = role;
    try { sessionStorage.setItem('chillbox-demo-role', role); } catch { /* ignoré */ }
    return role;
  }
  async deconnexion() { this.roleMem = null; try { sessionStorage.removeItem('chillbox-demo-role'); } catch { /* ignoré */ } }
  async tout(de, a) {
    this.charger();
    const t0 = new Date(de).getTime(), t1 = new Date(a).getTime();
    return {
      resas: this.d.resas.filter(r => { const s = new Date(r.start_at).getTime(); return s >= t0 && s < t1; }).sort((x, y) => x.start_at.localeCompare(y.start_at)),
      paiements: this.d.paiements.filter(p => { const s = new Date(p.created_at).getTime(); return s >= t0 && s < t1; }),
      clients: Object.values(this.d.clients), codes: this.d.codes, cartes: this.d.cartes, demandes: this.d.demandes,
    };
  }
  async modifier(id, champs) {
    this.charger();
    const r = this.d.resas.find(x => x.id === id);
    const avant = r.status;
    Object.assign(r, champs);
    if (champs.status && champs.status !== avant) this.effetsStatut(r, avant);
    this.sauver(); return r;
  }
  effetsStatut(r, avant) {
    // parrainage : le parrain gagne son crédit quand le filleul a terminé sa 1re session
    if (r.status === 'termine' && r.referral_code && !r.referral_rewarded) {
      const parrain = Object.values(this.d.clients).find(c => c.parrain_code === r.referral_code);
      if (parrain) { parrain.credit += CONFIG.parrainage.parrain; r.referral_rewarded = true; }
    }
    // annulation : on rend le crédit et la carte cadeau
    if (r.status === 'annule' && avant !== 'annule') {
      const c = this.d.clients[tel(r.phone)]; if (c && r.credit_used) c.credit += r.credit_used;
      if (r.gift_code && r.gift_used) { const g = this.d.cartes.find(x => x.code === r.gift_code); if (g) g.solde += r.gift_used; }
    }
  }
  async encaisser(id, montant, moyen, type) {
    this.charger();
    const r = id ? this.d.resas.find(x => x.id === id) : null;
    this.payer(r, Number(montant), moyen, type);
    return r;
  }
  async prolonger(id) {
    this.charger();
    const r = this.d.resas.find(x => x.id === id);
    const fin = new Date(r.end_at).getTime(), ext = CONFIG.prolongation.minutes * MIN;
    const autres = this.d.resas.filter(x => x.id !== id && (x.box || 'box1') === (r.box || 'box1') && estActive(x) && x.status !== 'termine');
    const conflit = [...autres, ...this.d.blocages].some(o => new Date(o.start_at).getTime() < fin + ext + CONFIG.battementMin * MIN && new Date(o.end_at).getTime() > fin);
    if (conflit) throw new ErreurCreneau('La box est réservée juste après : prolongation impossible.');
    if (fin + ext > debutJour(jourISO(new Date(r.start_at))).getTime() + CONFIG.fermeture * HEURE) throw new ErreurCreneau('La prolongation dépasserait l\'heure de fermeture.');
    r.end_at = new Date(fin + ext).toISOString();
    r.extension_minutes = (r.extension_minutes || 0) + CONFIG.prolongation.minutes;
    r.extension_amount = (r.extension_amount || 0) + CONFIG.prolongation.prix;
    r.amount += CONFIG.prolongation.prix;
    this.sauver(); return r;
  }
  async ajouterOption(id, code) {
    this.charger();
    const r = this.d.resas.find(x => x.id === id), o = CONFIG.options.find(x => x.code === code);
    r.options = [...(r.options || []), { code, libelle: o.nom + ' (sur place)', montant: o.prix, qte: 1 }];
    r.amount += o.prix; this.sauver(); return r;
  }
  async ajouterManuelle(r) {
    this.charger();
    const n = { id: crypto.randomUUID(), ref: nouvelleRef(), box: 'box1', confirmed_sent: false, reminder_sent: false, review_sent: false,
      created_at: new Date().toISOString(), paid_at: null, source: 'staff', notes: '', options: [], discount: 0, discount_label: '', promo_code: '',
      credit_used: 0, gift_used: 0, gift_code: '', paid_amount: 0, extension_minutes: 0, extension_amount: 0, rating: null, review: '', review_public: false,
      cleaned_at: null, cleaning: [], incident: '', referral_code: '', referral_rewarded: false, ...r, status: 'en_attente' };
    this.d.resas.push(n);
    const p = tel(n.phone);
    this.d.clients[p] = this.d.clients[p] || { phone: p, name: n.name, blacklisted: false, notes: '', parrain_code: nouveauCode('P-'), credit: 0 };
    if (r.status === 'paye') this.payer(n, n.amount, r.moyen || 'especes', 'solde', null, false);
    this.sauver(); return n;
  }
  async modifierClient(phone, champs) { this.charger(); const p = tel(phone); this.d.clients[p] = this.d.clients[p] || { phone: p, name: '', blacklisted: false, notes: '', parrain_code: nouveauCode('P-'), credit: 0 }; Object.assign(this.d.clients[p], champs); this.sauver(); }
  async creerCode(c) { this.charger(); if (this.d.codes.some(x => x.code === c.code)) throw new Error('Ce code existe déjà.'); this.d.codes.push(c); this.sauver(); }
  async modifierCode(code, champs) { this.charger(); Object.assign(this.d.codes.find(x => x.code === code), champs); this.sauver(); }
  async activerCarte(code, moyen) {
    this.charger();
    const c = this.d.cartes.find(x => x.code === code);
    c.statut = 'active'; c.solde = c.montant;
    this.d.paiements.push({ id: crypto.randomUUID(), booking_id: null, ref: c.code, amount: c.montant, method: moyen, kind: 'cadeau', created_at: new Date().toISOString() });
    this.sauver(); return c;
  }
  async modifierDemande(id, champs) { this.charger(); Object.assign(this.d.demandes.find(x => x.id === id), champs); this.sauver(); }
  async blocagesListe(de, a) {
    this.charger();
    const t0 = new Date(de).getTime(), t1 = new Date(a).getTime();
    return this.d.blocages.filter(b => new Date(b.end_at).getTime() > t0 && new Date(b.start_at).getTime() < t1);
  }
  async bloquer(b) { this.charger(); this.d.blocages.push({ id: crypto.randomUUID(), box: 'box1', ...b }); this.sauver(); }
  async debloquer(id) { this.charger(); this.d.blocages = this.d.blocages.filter(b => b.id !== id); this.sauver(); }
  async reinitialiser() { try { localStorage.removeItem(this.cle); } catch { /* ignoré */ } this.memoire = null; this.charger(); }
}

// ======================= SUPABASE =======================
class MagasinSupabase {
  constructor(sb) { this.sb = sb; this.demo = false; }
  verif({ data, error }) {
    if (error) {
      const m = error.message || '';
      if (/CRENEAU_PRIS|TROP_TARD|HORS_HORAIRES|PROLONGATION_IMPOSSIBLE/.test(m)) throw new ErreurCreneau(m.includes('PROLONGATION') ? 'La box est réservée juste après : prolongation impossible.' : 'Ce créneau vient d\'être pris. Choisissez-en un autre.');
      const clients = { CLIENT_BLOQUE: 'Nous ne pouvons pas prendre votre réservation en ligne. Écrivez-nous sur WhatsApp.', TROP_DE_RESERVATIONS: 'Vous avez déjà des réservations en attente de paiement. Payez-les ou écrivez-nous sur WhatsApp.', CODE_INCONNU: 'Code inconnu.', CODE_INACTIF: 'Ce code n\'est plus actif ou a expiré.', CODE_CREUSES: 'Ce code est valable seulement en heures creuses.', CODE_PARRAIN: 'Ce code parrain ne peut pas être utilisé : il est réservé à une première visite, et pas à son propriétaire.', AVIS_INTROUVABLE: 'Réservation introuvable ou pas encore terminée : vérifiez le numéro et votre téléphone.', TROP_DE_DEMANDES: 'Vous avez déjà envoyé plusieurs demandes aujourd\'hui. Écrivez-nous sur WhatsApp.', COORDONNEES_INVALIDES: 'Nom ou numéro incomplet.', PERSONNES_INVALIDE: 'Nombre de personnes invalide.' };
      const k = Object.keys(clients).find(x => m.includes(x));
      if (k) throw new ErreurClient(clients[k]);
      throw new Error(m);
    }
    return data;
  }
  async reglages() { return this.verif(await this.sb.rpc('public_settings')); }
  async occupes(de, a, box = 'box1') { return this.verif(await this.sb.rpc('get_busy', { p_from: new Date(de).toISOString(), p_to: new Date(a).toISOString(), p_box: box })); }
  async infoClient(phone) { return this.verif(await this.sb.rpc('client_info', { p_phone: phone })); }
  async devis(p) {
    return this.verif(await this.sb.rpc('quote_booking', { p_phone: p.phone || '', p_formula: p.formula, p_start: p.start ? new Date(p.start).toISOString() : null, p_options: p.options || {}, p_code: p.code || '' }));
  }
  async reserver(p) {
    return this.verif(await this.sb.rpc('create_booking', { p_name: p.name, p_phone: p.phone, p_guests: Number(p.guests), p_formula: p.formula,
      p_start: new Date(p.start).toISOString(), p_box: p.box || 'box1', p_options: p.options || {}, p_code: p.code || '', p_experience: p.experience || '', p_source: p.source || '' }));
  }
  async demande(p) { return this.verif(await this.sb.rpc('create_request', { p_type: p.type, p_name: p.name, p_phone: p.phone, p_details: p.details || '', p_date: p.date || null, p_formula: p.formula || null, p_amount: Number(p.montant) || 0, p_recipient: p.beneficiaire || '' })); }
  async avisPublics() { return this.verif(await this.sb.rpc('public_reviews')); }
  async laisserAvis(ref, phone, note, texte) { this.verif(await this.sb.rpc('submit_review', { p_ref: ref, p_phone: phone, p_rating: Number(note), p_text: texte })); }
  async connecte() { const { data } = await this.sb.auth.getSession(); return data.session ? (this.verif(await this.sb.rpc('my_role')) || null) : null; }
  async connexion(email, motDePasse) { this.verif(await this.sb.auth.signInWithPassword({ email, password: motDePasse })); const r = this.verif(await this.sb.rpc('my_role')); if (!r) { await this.sb.auth.signOut(); throw new Error('Compte non autorisé.'); } return r; }
  async deconnexion() { await this.sb.auth.signOut(); }
  async tout(de, a) {
    const iso = x => new Date(x).toISOString();
    const [resas, paiements, clients, codes, cartes, demandes] = await Promise.all([
      this.sb.from('bookings').select('*').gte('start_at', iso(de)).lt('start_at', iso(a)).order('start_at'),
      this.sb.from('payments').select('*').gte('created_at', iso(de)).lt('created_at', iso(a)),
      this.sb.from('customers').select('*'), this.sb.from('promo_codes').select('*'), this.sb.from('gift_cards').select('*'),
      this.sb.from('requests').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    return { resas: this.verif(resas), paiements: this.verif(paiements), clients: this.verif(clients), codes: this.verif(codes), cartes: this.verif(cartes), demandes: this.verif(demandes) };
  }
  async modifier(id, champs) { return this.verif(await this.sb.from('bookings').update(champs).eq('id', id).select().single()); }
  async encaisser(id, montant, moyen, type) { return this.verif(await this.sb.rpc('record_payment', { p_booking: id, p_amount: Number(montant), p_method: moyen, p_kind: type })); }
  async prolonger(id) { return this.verif(await this.sb.rpc('extend_booking', { p_booking: id })); }
  async ajouterOption(id, code) { return this.verif(await this.sb.rpc('add_option', { p_booking: id, p_option: code })); }
  async ajouterManuelle(r) { return this.verif(await this.sb.rpc('staff_add_booking', { p: r })); }
  async modifierClient(phone, champs) { this.verif(await this.sb.from('customers').update(champs).eq('phone', phone)); }
  async creerCode(c) { this.verif(await this.sb.from('promo_codes').insert(c)); }
  async modifierCode(code, champs) { this.verif(await this.sb.from('promo_codes').update(champs).eq('code', code)); }
  async activerCarte(code, moyen) { return this.verif(await this.sb.rpc('activate_gift_card', { p_code: code, p_method: moyen })); }
  async modifierDemande(id, champs) { this.verif(await this.sb.from('requests').update(champs).eq('id', id)); }
  async blocagesListe(de, a) {
    return this.verif(await this.sb.from('blocks').select('*').lt('start_at', new Date(a).toISOString()).gt('end_at', new Date(de).toISOString()).order('start_at'));
  }
  async bloquer(b) { this.verif(await this.sb.from('blocks').insert({ box: 'box1', ...b })); }
  async debloquer(id) { this.verif(await this.sb.from('blocks').delete().eq('id', id)); }
}

let magasin;
export async function ouvrirMagasin() {
  if (magasin) return magasin;
  if (CONFIG.supabaseUrl && CONFIG.supabaseCle) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    magasin = new MagasinSupabase(createClient(CONFIG.supabaseUrl, CONFIG.supabaseCle));
    try { const r = await magasin.reglages(); if (r) for (const k of SETTINGS_KEYS) if (r[k] !== undefined) CONFIG[k] = r[k]; } catch { /* réglages locaux */ }
  } else {
    magasin = new MagasinDemo();
  }
  return magasin;
}
