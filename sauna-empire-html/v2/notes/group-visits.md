# Gruppebesøg

Første færdige lag af enkeltstående gæsteforespørgsler, tilgængeligt under Business > Visits. Det er fælles besøg i den almindelige park, ikke eksklusiv udlejning eller en hotelkalender.

- Cold-water club: 3 gæster, sauna, afkøling og hvile. Forberedelse 60 kr, bonus op til 240 kr.
- An afternoon to unwind: 4 gæster, sauna og hvile. Forberedelse 80 kr, bonus op til 300 kr.
- Ritual circle: 4 gæster, gennemført gus, afkøling og hvile. Forberedelse 120 kr, bonus op til 480 kr. Kræver mester og en faktisk ledig tid i gus-planen.

To forespørgsler vises ad gangen. De kan accepteres eller fravælges uden straf eller loginfrist. Hver lokation kan have ét accepteret besøg ad gangen. Tidspunktet vælges inden for åbningstiden med mindst 30 spilminutters forberedelse. Hele besøget har et vindue på 180 spilminutter, cirka 26 virkelige minutter. Uret accelereres ikke. Åbningstider kan først ændres, når det accepterede besøg er afsluttet.

Hvert medlem går ind gennem receptionen, køber en billet til den aftalte pris og bruger de almindelige faciliteter og køer. Der reserveres ikke skjulte eller ekstra sæder. Bonussen beregnes pr. gæst, der faktisk fik de ønskede aktiviteter og sluttede besøget med mindst tre stjerner. Ingen manuel indløsning. Mund-til-mund-effekten er lille og begrænset. Billetter og bonus indgår i dagens entréindtægt, forberedelse i dagens øvrige udgifter. Gus-tillæg, materialer, køb og drift ligger i de almindelige konti.

En gemt medlemsoversigt bevarer identitet, aktiviteter, billet og tilfredshed. Et gemt ritual fastholder sin tid og kan genoptages midt i gus uden ny materialebetaling, gentaget gus-tillæg eller dobbelt programresultat. Lokationer med besøg afvikler den almindelige gæstesimulation i baggrunden, også ved lokationsskift. En gemt tidsmarkør forhindrer dobbelte driftsafregninger. Den eksisterende grænse på én aktiv uge under længere fravær gælder stadig for alle lokationer.

Det seneste resultat vises før nye forespørgsler. Det viser faktisk fremmøde, aktiviteter, tilfredse medlemmer, billetindtægt, bonus, forberedelse og råd til næste besøg. Vælg en navngiven gæst for at finde personen i parken. Er personen inde i en sauna, anvendes den eksisterende Look Inside-funktion og dens tag-/vægvisning.

## Kontrol

`npm run test:groups` tester 11 simulationsforløb samt panelhandlinger, gemning, kameramål og resultatplacering i en DOM. `npm run build` producerer den selvstændige spilfil. `node tools/group-fixture.mjs` opretter lokale QA-scenarier i dist/group-qa.html; siden følger ikke med den normale spilfil.

Booking og mobilstatus blev visuelt kontrolleret i den tidligere lokale session. Efter flytning til dette miljø består alle test igen, men cloud-browseren kunne ikke nå testserveren. Ny visuel kontrol af resultatkort og Find in park er derfor stadig udestående. DOM-kontrollen erstatter ikke denne visuelle kontrol.

## Afgrænsning og næste arbejde

Spillet har stadig lokal browsergemning. Fælles fast tid og serialiserbare besøg er et fundament for en server, ikke implementeret multiplayer eller serverautoritet. Der er ingen rigtige betalinger. Næste designarbejde: flere gæstetyper med selvstændige oplevelser, mere konkrete spor i gus-journalen og længere menneskelige spilforløb for at vurdere tempo og variation.
