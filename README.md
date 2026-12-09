# PokéAlex

Application personnelle de prix des cartes Pokémon (FR / JAP / EN), hébergée gratuitement sur GitHub Pages.

- `app/` : l'application (une page web installable sur iPhone et Mac).
  - `index.html` : la page · `app.css` : le style · `app.js` : le code · `sw.js` : fonctionnement hors ligne.
- `scripts/nightly.mjs` : calcul de nuit (prix, tendances, listes Stock) lancé par GitHub Actions.
- Branche `data` : données calculées chaque nuit.

## Secret GitHub à créer

- `NTFY_TOPIC` : nom du canal ntfy des notifications du matin (privé, jamais écrit dans le dépôt).
- `STOCK_TOKEN` : clé d'accès au dépôt privé du stock.
