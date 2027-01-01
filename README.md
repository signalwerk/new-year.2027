# Eine Reihe

Mit nur einer Taste hältst du eine ganze Truppe kleiner, marschierender Wesen am Leben.

## Live Versions

- <https://signalwerk.github.io/new-year.2027/dev/> – Spiel ohne persönlichen Gruss
- <https://signalwerk.github.io/new-year.2027/game/neo/> – Mit Neujahrsgruss für Neo
- <https://signalwerk.github.io/new-year.2027/luan/> – Mit Neujahrsgruss für Luan

## Entwicklung

    npm install
    npm run dev        # zeigt auch eine Adresse fürs Handy im selben WLAN an
    npm run build      # erzeugt in dist/ eine statische Website für jeden beliebigen Unterordner

Die Texte der Neujahrsgrüsse stehen in `src/greetings.ts`.

## Steuerung

**Tippe auf den Bildschirm** oder drücke die **Leertaste**. Die erste Figur hüpft und hinterlässt
drei kleine Striche auf dem Boden. Alle anderen hüpfen, sobald sie die Striche erreichen.
Jeder Sprung ist gleich hoch. Es kommt also auf den richtigen Moment an.

- Dinge mit schwarzem Umriss kannst du schieben, umwerfen oder als Fahrzeug benutzen.
  Was ganz schwarz ist, ist gefährlich.
- Teilt sich der Weg, nimmt jede Hälfte der Truppe eine andere Strecke. Ein Tipp lässt beide
  Anführer hüpfen. Behalte beide Wege im Blick. Auf den hohen Plattformen warten mehr Freunde,
  unten lauern dafür mehr Gefahren.
- Lande in der Schale des Katapults, um zu den Freunden oben auf dem Vorsprung zu fliegen.
  Wenn du einfach darüberläufst, passiert nichts.
- Die Glocke über dem einen Weg öffnet das schwarze Tor auf dem anderen. Bleibt die Glocke
  stumm, rennen die ersten drei das Tor mit dem Kopf ein.
- Hüpf gegen den Pfeilknopf, um die Schwerkraft umzukehren. An der Decke warten viele Freunde.
  Bevor die Decke endet, musst du den zweiten Knopf treffen, sonst fällst du in den Himmel.
- Bei einem Zusammenstoß mit einer schwarzen Figur verliert jede Seite eine Figur. Spring ihr
  auf den Kopf oder wirf ein Spielzeug auf sie. Bei Stacheln hilft nur Drüberspringen.
  Vögel fliegen genau auf Sprunghöhe.
- Je weiter hinten eine Figur läuft, desto ungenauer springt sie ab. Je größer die Truppe,
  desto länger die Reihe. Plane beim Hüpfen etwas Spielraum ein.
- Walzen und anstürmende Gegner rollen die ganze Reihe auf. Hüpf früh genug, damit auch die
  Letzten durchkommen. Die Ersten lösen Fallen für alle aus, die ihnen folgen. Wer zu tief
  über die Grube springt, landet im Maul des Schnappers.
- **Der Sprung wandert weiter.** Wenn eine Figur nach der anderen ausscheidet, erreicht dein
  Tipp die nächste, die noch auf den Beinen ist. Der Sprung wandert schneller durch die Reihe
  als die Gefahr. So kannst du sogar die letzte Figur retten. Erwischt es die erste gleich nach
  deinem Tipp, übernimmt die nächste ihren Sprung.
- Auf drei Wegen hüpfen drei Anführer. Sechs Figuren passen in die Lore und springen oder
  stürzen gemeinsam. Die halbe Truppe kann zu einem Riesen verschmelzen, der alles Schwarze
  platttritt. Über Abgründe muss auch er springen. Auf der Mondstrecke wird jeder Sprung zum Flug.
- Ein schwarzer Vogel entführt einen Teil der Truppe im Käfig. Hüpf gegen den Käfig, wenn der
  Vogel tiefer fliegt. Beim dritten Treffer kommen alle frei.
- Für zehn Punkte auf dem Weg bekommst du eine neue Figur. Berühre einzelne Wanderer,
  Freunde in Seifenblasen und entgegenkommende Gruppen, damit sie sich dir anschließen.
- Spring durch den ×2-Reifen. Eine Figur springt hinein, zwei kommen heraus. Die Punkte am
  Reifen zeigen, wie oft das noch klappt. Drei Treffer öffnen einen Käfig.
- Bomben zünden bei der ersten Berührung und reißen Löcher in den Weg. Bei Sägen siehst du,
  wie weit sie reichen. Wenn der Riese kommt, trödle nicht!
- Jeder Schritt jeder Figur zählt. Mit einer großen Truppe wächst dein Punktestand schneller.
- Mit der Pausentaste oben, `P` oder `Esc` pausierst du das Spiel. Mit `M` schaltest du den Ton
  aus und wieder ein. Je größer die Truppe, desto mehr Instrumente spielen mit.

## Aufbau des Projekts

| Datei | Inhalt |
| --- | --- |
| `src/tuning.ts` | Werte für das Spielgefühl |
| `src/level.ts` | Streckenabschnitte wie Gruben, Brücken und Wippen und ihre Reihenfolge |
| `src/sim.ts` | Physik und Spielregeln ohne DOM |
| `src/render.ts` | Grafik und Schrift im Aufkleberstil |
| `src/audio.ts` | Die Marschkapelle |
| `tools/playtest.ts` | Mit `npm run playtest` spielt ein Bot viele Runden und zeigt, wo Figuren verloren gehen. |

## Ranglisten

Nach einer Runde kannst du deine Schritte mit «Eintragen» unter einem Namen speichern.
Das Spiel merkt sich pro Browser und Version den zuletzt eingetragenen Namen. Für Neo, Luan und
die neutrale Version gibt es je zwei Listen. «Beste Runde» zählt den höchsten Einzelwert,
«Schritte insgesamt» summiert die eingetragenen Runden pro Name. Beide Listen zeigen die
ersten fünf Plätze. Ohne Verbindung zeigt das Spiel die Einträge dieses Browsers.
Offene Einträge werden bei der nächsten Verbindung zur
Rangliste übertragen.

Ein Cloudflare Worker bedient alle drei Versionen über `/leaderboards/neo`, `/leaderboards/luan`
und `/leaderboards/dev`. Die Worker-Konfiguration liegt in `worker/wrangler.jsonc`.

    npx wrangler dev --config worker/wrangler.jsonc
    VITE_LEADERBOARD_URL=http://localhost:8787 npm run dev
    npx wrangler deploy --config worker/wrangler.jsonc

GitHub Pages liest die veröffentlichte Worker-URL aus der Repository-Variable
`VITE_LEADERBOARD_URL`. Ohne diese Variable verwendet das Spiel nur den lokalen Speicher.

Die Schrift [Allo](https://allo.joshpuckett.me/) von Josh Puckett steht unter der
[SIL Open Font License](public/fonts/OFL.txt). Die mitgelieferte Webschrift enthält die
druckbaren ASCII-Zeichen, deutsche Umlaute, ß, ẞ und das Malzeichen. Sie basiert auf Allo 1.2.5
mit `ROND=100`, `wght=700`, `opsz=14` und gleich breiten Ziffern (`tnum`).
