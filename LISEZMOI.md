# Chill Box : web app de réservation (zéro franc)

## Les pages
- `index.html` : le site client. La box, les 3 expériences, la galerie, les tarifs et bons plans, le calendrier des disponibilités, la réservation (formule, jour, heure, expérience, options, code promo / carte cadeau / code parrain, acompte Wave), la liste d'attente quand c'est complet, les cartes cadeaux, les devis entreprises et les avis.
- `avis.html` : page où le client laisse sa note (le lien part dans le message « Merci + avis »).
- `admin.html` : le back-office.
  - **Gérant** : tout.
  - **Staff** : Aujourd'hui, Planning, À faire, Réservations, Ajouter, Demandes (sans Clients, Codes, Avis, Chiffres).

## Ce que fait le back-office
- Minuteur de session avec alertes sonores, **prolongation +1 h à 15 000 F** (refusée si la box est réservée juste après), ajout d'option sur place, encaissement (Wave ou espèces, acompte ou solde), reste à payer.
- Fin de session : liste de ménage à cocher et note d'incident.
- Caisse du jour (Wave / espèces), export CSV des paiements.
- Messages WhatsApp prêts à envoyer : confirmation, rappel, relance d'acompte, merci + lien d'avis + code parrain.
- Clients : visites, dépenses, absences, notes, crédit, blocage.
- Codes promo (%, montant, heures creuses seulement, limite d'utilisations, date de fin) et cartes cadeaux.
- Demandes : liste d'attente, devis, cartes cadeaux à activer.
- Avis : choisir ceux qui s'affichent sur le site.
- Chiffres : encaissé, occupation, panier moyen, prolongations, options, réductions, carte des heures les plus demandées, expériences, sources, codes.

## Réglages
- `js/config.js` : numéro WhatsApp, lien Wave, adresse, prix, options, acompte, heures creuses, fidélité, parrainage, prolongation, horaires, boxes, clés Supabase.
- En ligne (Supabase), les prix et règles sont relus dans la table `settings` : pour changer un prix, modifiez-le **dans `settings`** (Table Editor) et dans `config.js`.

Sans clés Supabase dans `config.js`, l'app tourne en **mode démo** : les données restent dans le navigateur. Codes du back-office : 1234 (gérant), 0000 (staff).

## Mise en ligne gratuite
1. Supabase (supabase.com, offre Free) : créer un projet, région Europe (Francfort ou Londres), coller `supabase/schema.sql` dans SQL Editor puis Run.
2. Supabase > Authentication > Users > Add user : un compte pour vous, un pour chaque staff. Puis dans SQL Editor :
   `insert into public.staff (email, role) values ('rocket.corp2025@gmail.com', 'gerant');`
   `insert into public.staff (email, role) values ('email-du-staff', 'staff');`
3. Supabase > Authentication > Sign In / Providers : désactiver « Allow new users to sign up ».
4. Supabase > Project Settings > API : copier Project URL et la clé `anon` publique dans `js/config.js` (`supabaseUrl`, `supabaseCle`).
5. Coller le lien Wave Business dans `lienWave` (ou le numéro Wave dans `numeroWave`), l'adresse dans `adresse`.
6. Cloudflare Pages (pages.cloudflare.com, gratuit) : Create > Pages > Upload assets > déposer le dossier. Adresse du type `chillbox.pages.dev`.

Une 2e box ? Ajoutez-la dans `boxes` (config.js et table settings) : le site propose le choix de box et le back-office a un planning par box.
