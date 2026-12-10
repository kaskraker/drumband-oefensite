# Speeldata uit een MuseScore-pdf (zonder .mscz)

Gebruikt voor Jungle Express: de pdf's zijn uit MuseScore 2 geëxporteerd, dus noten, rusten,
waardestrepen, vlaggen, tremolo's, voorslagen, accenten en dynamiek staan er als vectorinfo in.

- `full.py`: leest de volledige partituur (`full.pdf`, alle notenbalken) en bepaalt per maat de noten
  met hun tijd; maten die niet op 2 tellen uitkomen, worden rechtgezet met de tijdsposities van de andere balken.
- `parts.py`: vindt de maatvakken in de losse partijen (voor de meelopende markering).
- `gen.py`: schrijft `score/jungle-express.json` (herhalingen en volta's staan daar met de hand in).

Vereist `pip install pymupdf`. Draaien vanuit de map met `full.pdf`.
