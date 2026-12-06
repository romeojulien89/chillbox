// Abidjan est en UTC+0 toute l'année : on calcule tout en UTC.
import { CONFIG } from './config.js';

export const MIN = 60000;
export const HEURE = 60 * MIN;
export const JOUR = 24 * HEURE;

export function jourISO(d) { return new Date(d).toISOString().slice(0, 10); }
export function debutJour(iso) { return new Date(iso + 'T00:00:00Z'); }
export function ajouterJours(iso, n) { return jourISO(debutJour(iso).getTime() + n * JOUR); }

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const JOURS_C = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function heure(d) {
  const x = new Date(d);
  return String(x.getUTCHours()).padStart(2, '0') + 'h' + String(x.getUTCMinutes()).padStart(2, '0');
}
export function dateLongue(d) {
  const x = new Date(d);
  return `${JOURS[x.getUTCDay()]} ${x.getUTCDate()} ${MOIS[x.getUTCMonth()]}`;
}
export function dateCourte(d) {
  const x = new Date(d);
  return { jour: JOURS_C[x.getUTCDay()], num: x.getUTCDate(), mois: MOIS_C[x.getUTCMonth()] };
}
export function prix(n) { return Number(n).toLocaleString('fr-FR').replace(/ | /g, ' ') + ' F'; }

// Une réservation occupe-t-elle encore la box ?
export function estActive(r, maintenant = Date.now()) {
  if (['paye', 'en_cours', 'termine'].includes(r.status)) return true;
  if (r.status === 'en_attente') return maintenant - new Date(r.created_at).getTime() < CONFIG.blocageMin * MIN;
  return false;
}

// Liste des départs possibles pour un jour et une durée donnés.
// occupes = [{start_at, end_at}] (réservations actives + blocages)
export function creneaux(iso, heures, occupes, maintenant = Date.now()) {
  const base = debutJour(iso).getTime();
  const premier = base + CONFIG.ouverture * HEURE;
  const dernier = base + CONFIG.fermeture * HEURE - heures * HEURE;
  const battement = CONFIG.battementMin * MIN;
  const res = [];
  for (let t = premier; t <= dernier; t += CONFIG.pasCreneauMin * MIN) {
    const fin = t + heures * HEURE;
    const tropTot = t < maintenant + CONFIG.delaiMinMin * MIN;
    const pris = occupes.some(o => {
      const s = new Date(o.start_at).getTime(), e = new Date(o.end_at).getTime();
      return t < e + battement && fin + battement > s;
    });
    res.push({ debut: new Date(t), fin: new Date(fin), libre: !tropTot && !pris });
  }
  return res;
}

// Numéro ivoirien -> format international pour WhatsApp
export function numeroInternational(tel) {
  let n = String(tel || '').replace(/\D/g, '');
  if (n.startsWith('00')) n = n.slice(2);
  if (n.length === 10 && n.startsWith('0')) n = '225' + n;
  if (n.length === 8) n = '225' + n;
  return n;
}
export function lienWhatsApp(tel, texte) {
  return `https://wa.me/${numeroInternational(tel)}?text=${encodeURIComponent(texte)}`;
}
export function prenom(nom) { return String(nom || '').trim().split(/\s+/)[0] || ''; }
