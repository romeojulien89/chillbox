// Calcul du prix d'une réservation. Même règles que la fonction quote_booking de la base.
import { CONFIG } from './config.js';

export const formuleDe = code => CONFIG.formules.find(f => f.code === code);
export const optionDe = code => CONFIG.options.find(o => o.code === code);

export function enHeuresCreuses(start) {
  const d = new Date(start);
  const jour = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  const hc = CONFIG.heuresCreuses;
  return !!hc && hc.jours.includes(jour) && h >= hc.de && h < hc.a;
}

export function prochaineFidelite(visites) {
  const n = CONFIG.fidelite.toutesLes;
  return n > 0 && visites % n === n - 1;
}

// client = { visites, credit, dejaVenu } ; code = objet résolu ou null
// code : { type: 'promo', code, pourcent, montant, creusesSeulement } | { type: 'parrain', code } | { type: 'cadeau', code, solde }
export function calculer({ formuleCode, start, options = {}, client = {}, code = null }) {
  const f = formuleDe(formuleCode);
  const base = f ? f.prix : 0;
  const visites = client.visites || 0;
  const candidats = [];
  if (start && enHeuresCreuses(start)) candidats.push({ libelle: `Heures creuses -${CONFIG.heuresCreuses.reduction} %`, montant: Math.round(base * CONFIG.heuresCreuses.reduction / 100), type: 'creuses' });
  if (prochaineFidelite(visites)) candidats.push({ libelle: `Fidélité : ${visites + 1}e session -${CONFIG.fidelite.reduction} %`, montant: Math.round(base * CONFIG.fidelite.reduction / 100), type: 'fidelite' });
  let codeRefuse = null;
  if (code && code.type === 'promo') {
    if (code.creusesSeulement && !(start && enHeuresCreuses(start))) codeRefuse = 'Ce code est valable seulement en heures creuses.';
    else candidats.push({ libelle: `Code ${code.code}`, montant: Math.min(base, code.pourcent ? Math.round(base * code.pourcent / 100) : (code.montant || 0)), type: 'promo' });
  }
  if (code && code.type === 'parrain') {
    if (client.dejaVenu) codeRefuse = 'Le code parrain est réservé à une première visite.';
    else candidats.push({ libelle: `Parrainage ${code.code}`, montant: Math.min(base, CONFIG.parrainage.filleul), type: 'parrain' });
  }
  const reduction = candidats.sort((a, b) => b.montant - a.montant)[0] || null;
  const optionsLignes = Object.entries(options).filter(([, q]) => q > 0).map(([c, q]) => {
    const o = optionDe(c); return o ? { code: c, libelle: q > 1 ? `${o.nom} × ${q}` : o.nom, montant: o.prix * q, qte: q } : null;
  }).filter(Boolean);
  const optionsTotal = optionsLignes.reduce((s, o) => s + o.montant, 0);
  const sousTotal = Math.max(0, base - (reduction ? reduction.montant : 0)) + optionsTotal;
  const credit = Math.min(client.credit || 0, sousTotal);
  const cadeau = code && code.type === 'cadeau' ? Math.min(code.solde || 0, sousTotal - credit) : 0;
  const total = sousTotal - credit - cadeau;
  const acompte = total <= 0 ? 0 : (CONFIG.acompte > 0 ? Math.min(CONFIG.acompte, total) : total);
  return { base, reduction, optionsLignes, optionsTotal, sousTotal, credit, cadeau, total, acompte, reste: total - acompte, codeRefuse };
}
