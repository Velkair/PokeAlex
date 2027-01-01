#!/bin/bash
# Tous les tests du code, dans l'environnement figé (prix, internet, horloge) : même commande sur GitHub et avant chaque envoi.
#   tests/tout.sh <dossier du site> <dossier des données figées>      options : J=4 (en même temps), T="lots vinted" (seulement ceux-là), ESSAIS=2
cd "$(dirname "$0")/.."; SITE=$(realpath "$1"); FIGE=$(realpath "$2"); J=${J:-4}; ESSAIS=${ESSAIS:-2}; L=${LOGS:-tlog}; rm -rf "$L"; mkdir -p "$L"
T=${T:-e2e features ppt stockedit vinted galerie gradees doubles photodur idees essentiel sauvegarde achats lots semaine prixvente gradation finalisees lisible fenetres}
TS=$(mktemp -d); cp -r "$SITE/." "$TS/"; rm -rf "$TS/data"; cp -r "$FIGE/public" "$TS/data"
PORT=$(python3 -c "import socket;s=socket.socket();s.bind(('',0));print(s.getsockname()[1])")
python3 -m http.server "$PORT" -d "$TS" > /dev/null 2>&1 & SRV=$!; trap 'kill $SRV 2>/dev/null; rm -rf "$TS"' EXIT
for i in $(seq 50); do curl -s -o /dev/null "localhost:$PORT/" && break; sleep .2; done
export APP_URL="http://localhost:$PORT/" PYTHONPATH="$PWD/tests/lib" TEST_NET="${TEST_NET-$FIGE/net}" TEST_NOW="${TEST_NOW-$(cat "$FIGE/now")}" TEST_SLOW="${TEST_SLOW:-3}" PYTHONUNBUFFERED=1
un() { local t=$1 n rc=1 d=$SECONDS; for n in $(seq "$ESSAIS"); do [ "$n" = 1 ] || { echo "$t" >> "$L/rates"; cp "$L/$t.log" "$L/$t.essai$((n-1)).log"; sleep 5; }; timeout 900 python3 "tests/$t.py" > "$L/$t.log" 2>&1; rc=$?; [ $rc = 0 ] && break; done; echo $rc > "$L/$t.rc"; echo "$([ $rc = 0 ] && echo OK || echo KO) $t ($((SECONDS-d)) s$([ "$n" = 1 ] || echo ", essai $n"))"; }
for t in $T; do while [ "$(jobs -rp | grep -vx $SRV | wc -l)" -ge "$J" ]; do sleep .3; done; un "$t" & done
wait $(jobs -p | grep -vx $SRV)
ko=0; for t in $T; do [ "$(cat "$L/$t.rc" 2>/dev/null)" = 0 ] || { ko=1; echo "::group::Tests $t en échec"; tail -60 "$L/$t.log"; echo "::endgroup::"; echo "::error::Tests $t en échec"; }; done
[ -f "$L/rates" ] && for t in $(sort -u "$L/rates"); do echo "::warning::$t a eu besoin d'un 2e essai : test à fiabiliser"; grep -hE "^KO|Error" "$L/$t".essai*.log | head -5; done
grep -hE "RÉSEAU NON ENREGISTRÉ" "$L"/*.log | sort | uniq -c | sort -rn | head -10
exit $ko
