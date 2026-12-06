#!/bin/sh
# Nieuwe versie: version.txt en alle ?v=... in index.html krijgen hetzelfde nummer.
# Draai dit voor elke commit die gebruikers moeten krijgen; de site haalt dan zelf de nieuwe bestanden op.
cd "$(dirname "$0")/.." || exit 1
v=$(date +%s)
echo "$v" > version.txt
sed -i -E "s/\?v=[A-Za-z0-9]+\"/?v=$v\"/g" index.html
echo "versie $v"
