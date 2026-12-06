// ============================================================
//  RÉGLAGES DE LA CHILL BOX — le seul fichier à modifier
//  (en production, les prix sont aussi dans la base : voir LISEZMOI.md)
// ============================================================
export const CONFIG = {
  nom: 'Chill Box by Screen Light',

  // Numéro WhatsApp de la Chill Box, format international sans + ni espaces
  whatsapp: '2250777622227',

  // Lien de paiement Wave Business (à coller ici quand le compte marchand est ouvert)
  lienWave: '',
  // Numéro Wave qui reçoit les paiements, affiché si aucun lien n'est renseigné
  numeroWave: '',

  // Adresse donnée au client après réservation (laisser vide si pas encore fixée)
  adresse: '',

  // Box disponibles. Ajoutez une ligne le jour où une 2e box ouvre.
  boxes: [
    { code: 'box1', nom: 'Chill Box 1' },
  ],

  formules: [
    { code: '2h', heures: 2, prix: 30000, nom: 'Formule 2 heures' },
    { code: '3h', heures: 3, prix: 40000, nom: 'Formule 3 heures' },
  ],
  maxPersonnes: 6,

  // Prolongation sur place (décidé par Roméo : 15 000 F l'heure)
  prolongation: { minutes: 60, prix: 15000 },

  // Acompte pour bloquer le créneau, le reste est payé sur place. 0 = paiement complet.
  acompte: 10000,

  // Heures creuses : réduction automatique (jours 1 = lundi … 7 = dimanche)
  heuresCreuses: { jours: [1, 2, 3, 4], de: 12, a: 17, reduction: 30 },

  // Fidélité : toutes les N sessions terminées, la suivante a X % de réduction
  fidelite: { toutesLes: 5, reduction: 50 },

  // Parrainage : réduction pour le filleul (1re visite) et crédit pour le parrain
  parrainage: { filleul: 5000, parrain: 5000 },

  // Options à ajouter au panier (prix à confirmer)
  options: [
    { code: 'anniv', nom: 'Pack anniversaire (déco + gâteau)', prix: 15000 },
    { code: 'snacks', nom: 'Plateau snacks', prix: 5000 },
    { code: 'boissons', nom: 'Pack 6 boissons fraîches', prix: 6000 },
  ],

  // Montants proposés pour les cartes cadeaux
  cartesCadeaux: [30000, 40000, 50000],

  experiences: ['Karaoké', 'Jeu', 'Cinéma'],
  sources: ['Instagram', 'Facebook', 'TikTok', 'Un ami', 'En passant devant', 'Autre'],

  // Horaires (heure d'Abidjan). 24 = minuit.
  ouverture: 12,
  fermeture: 24,
  pasCreneauMin: 30,    // un départ possible toutes les 30 minutes
  battementMin: 30,     // temps de rangement entre deux sessions
  blocageMin: 30,       // durée pendant laquelle un créneau non payé reste bloqué
  delaiMinMin: 60,      // on ne peut pas réserver moins d'1 h à l'avance
  joursOuverts: 21,     // on peut réserver jusqu'à 3 semaines à l'avance

  // Liste de ménage entre deux sessions
  menage: ['Table nettoyée', 'Sol aspiré', 'Micros rangés et chargés', 'Manettes rangées et chargées', 'Poubelle vidée', 'Écran et télécommande vérifiés', 'Clim et lumières remises à zéro'],

  // Base de données gratuite Supabase. Vide = mode démo (données gardées dans le navigateur)
  supabaseUrl: 'https://wdkubcoootwusguxgsvt.supabase.co',
  supabaseCle: 'sb_publishable_x2eI8xdo5aG5Swr5xW_3Ug_b5yKmsKn',

  // Codes du back-office en mode démo uniquement
  codeDemoGerant: '1234',
  codeDemoStaff: '0000',
};
