# PokéAlex

Application personnelle de prix des cartes Pokémon (FR / JAP / EN), hébergée gratuitement sur GitHub Pages.

- `app/` : l'application (une page web installable sur iPhone et Mac).
  - `index.html` : la page · `app.css` : le style · `app.js` : le code · `sw.js` : fonctionnement hors ligne.
- `scripts/nightly.mjs` : calcul de nuit (prix, tendances, listes Stock) lancé par GitHub Actions.
- Branche `data` : données calculées chaque nuit.

## Secret GitHub à créer

- `VAPID_PRIVATE` : clé privée des notifications de l'appli (Web Push). La clé publique correspondante est `VAPID_PUB` dans `app/app.js`.
- `NTFY_TOPIC` : ancien canal ntfy, utilisé seulement si aucun appareil n'a activé les notifications PokéAlex.
- `STOCK_TOKEN` : clé d'accès au dépôt privé du stock.

## Notifications

Chaque appareil les active dans Réglages › Notifications (sur iPhone : depuis l'icône de l'écran d'accueil, iOS 16.4 ou plus). Son adresse de notification est rangée dans `stock.json` (dépôt privé, `cfg.push`). GitHub Actions envoie les alertes avec `scripts/lib/notify.mjs`. Pour essayer : onglet Actions › « Notification de test » › Run workflow.
