# Contrôle des photos (à lancer à la main, ~20 min)
1. Export des URL de chaque carte (FR/EN/JA) depuis l'appli en ligne → /tmp/full/urls-<lang>.json
2. `python3 chk.py fr|en|ja` : chaque carte a-t-elle une photo qui répond ?
3. `python3 dup.py` : deux cartes de noms différents avec la même image = image fausse
4. `python3 sheet.py` : planches à vérifier à l'œil pour les images reliées par le nom (numéro différent)
Résultat du 9 déc. 2026 : 67 802 cartes, 6 images fausses écartées (svp-166/174/182/194/202/208, SWSH301, HGSS18), JA SCS (images Limitless décalées) écartées, 23 photos retrouvées.
