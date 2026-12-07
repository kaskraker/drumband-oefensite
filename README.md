# Oefensite Drumband Ingelmunster

Statische site op GitHub Pages (drumband.kunst-veredelt.be), geen build nodig.

## Opbouw
Eén pagina met een zwevende tabbalk onderaan, zoals de Pannenkoekenbak-app:

- **Nu**: het volgende optreden met zijn programma, "verder oefenen", wat binnenkort in de agenda staat en het laatste nieuws.
- **Oefenen**: de stukken voor het volgende optreden, daarna "Nu aan de beurt", Classics, techniek en oefeningen, en het archief.
- **Agenda**: alle data per maand, en onder "Nieuws" de berichten uit de nieuwsbrieven.
- **Metronoom**.

Bovenaan kies je Starters of Gevorderden; dat wordt onthouden. Je instrument kies je per stuk,
en de site onthoudt per stuk welk instrument je het laatst koos.

## Bestanden
- `index.html`: de schil (kop, tabbalk, metronoom, PDF-lezer)
- `data.js`: alle inhoud: `events` (agenda en optredens), `nieuws`, `pieces` (stukken) en `oefeningen`
- `css/style.css`, `js/app.js` (pagina's en routing), `js/player.js` (afspelen), `js/basics.js` (de basics)
- `files/`: partituren (PDF), per stuk · `video/`: oefenvideo's · `score/`: speeldata · `audio/`: drumgeluiden
- `fonts/`, `img/`: huisstijl (Lulo Clean, TT Commons) · `vendor/`: pdf.js

## Inhoud aanpassen in `data.js`
- **Optreden of agenda-item**: een regel in `events` met `datum` (JJJJ-MM-DD), `titel`, `voor`
  (`allen`, `starter` of `gevorderd`), eventueel `uur`, `plaats`, `tekst`. Een optreden krijgt
  `"optreden": true` en een `programma` met de id's van de stukken, bv. `["dynamiet"]`.
  Wat voorbij is, verdwijnt vanzelf.
- **Nieuws**: een regel in `nieuws` met `datum`, `bron` (bv. "Nieuwsbrief december"), `titel`, `voor`
  en `tekst` (een lijst alinea's). Het nieuwste bovenaan.
- **Stuk**: PDF's in `files/<stuk>/`, en het stuk in `pieces` met `status` `actueel`, `classic` of
  `archief` en `levels` (`starter`, `gevorderd`). Een partij enkel voor één groep: geef ze `levels`.

## Nieuwe versie online zetten
Draai `tools/bump.sh` voor elke commit. Dat zet een nieuw nummer in `version.txt` en in `index.html`.
De site controleert bij het openen en bij terugkeren in de app `version.txt`, en haalt bij een nieuw
nummer zelf alle bestanden vers op. Gebruikers hoeven dus niet meer te verversen.

## Afspelen met meelopende partituur
Voor stukken met een MuseScore-bestand speelt de site de partituur zelf af, met echte drumopnames,
in elk tempo, met een markering die meeloopt op de PDF. Marsvaardig Junior en Dynamiet werken zo.

1. Speeldata (notenbalk-nummer na de `:`; `_naam=` gebruikt een notenbalk enkel voor herhalingen):
   `python3 tools/mscz2json.py score/<stuk>.json snare=STUK.mscz:2 bas=STUK.mscz:3`
2. Maatposities van elke PDF: `python3 tools/pdfmaten.py files/<stuk>/<partij>.pdf <aantal maten>`,
   toe te voegen onder `boxes` in de json (zie `score/dynamiet.json`).
3. In `data.js`: `"score": "score/<stuk>.json"` en per partij een `"voice"` (`snare`, `bas` of `tenor`).

Het geluid (`audio/drums.wav`) komt uit de Versilian Community Sample Library (CC0), gebouwd met `tools/samples.py`.

## Statistiek
De site telt anoniem (willekeurig toestelnummer, geen namen) wat er gebeurt: openen, pagina's, stukken,
afspelen, video's, metronoom en pdf-downloads, met de duur. Opslag in Supabase (tabel `oefen_events`).
Instellen: voer `supabase/oefensite-statistiek.sql` uit in de Supabase SQL Editor, met je eigen code erin.
Dashboard: `statistiek.html` (met die code); `statistiek.html?demo` toont voorbeelddata.
Je eigen toestel niet meetellen: open de site één keer als drumband.kunst-veredelt.be/?notrack (terug meetellen: /?track).
