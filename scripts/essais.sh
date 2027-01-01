#!/bin/bash
# essais.sh <nombre> <attente en s> commande… : relance une commande qui dépend d'internet ou d'un serveur
n=$1; w=$2; shift 2
for i in $(seq "$n"); do "$@" && exit 0; rc=$?; [ "$i" -lt "$n" ] && { echo "::notice::Essai $i/$n raté ($1 ${2:-}) : nouvel essai dans $w s"; sleep "$w"; w=$((w * 2)); }; done
exit $rc
