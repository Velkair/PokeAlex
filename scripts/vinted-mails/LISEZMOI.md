# Ventes Vinted automatiques

Vinted envoie un mail à chaque vente. Ce script Google, installé dans **ton** compte, lit ces mails (lecture seule) et les donne à PokéAlex.

1. https://script.google.com → Nouveau projet, colle `Code.gs`.
2. Paramètres du projet → afficher `appsscript.json`, colle celui de ce dossier.
3. Choisis la fonction `essai`, Exécuter, puis autorise l'accès en lecture à Gmail.
4. Déployer → Nouveau déploiement → Application Web (exécuter en tant que toi, accès : tout le monde).
5. Copie l'adresse qui finit par `/exec` dans PokéAlex : Ventes → En cours → Mes ventes Vinted → Automatique.

L'adresse est secrète : ne la partage pas. Elle ne donne que les ventes (acheteur, montant, articles, date limite), jamais les mails.
