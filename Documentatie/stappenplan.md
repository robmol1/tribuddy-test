# Stappenplan TriBuddy — wat moet erin zitten

> **Dit bestand is leidend.** Omgezet op 2026-11-20 uit `Stappen_plan_wat_moet_er_in_zitten.docx`. Dat Word-bestand blijft ongewijzigd staan als origineel.
>
> **Stand van de status:** 2026-12-18

**Legenda status**

| Status | Betekenis |
|---|---|
| ✅ | Klaar en getest |
| 🔧 | Gebouwd, nog (deels) testen of SQL draaien |
| 🟡 | Deels gebouwd (zie toelichting) |
| ⏳ | Nog niet gebouwd |

## 1. Basic — nodig voor de eerste bruikbare versie

Onderstaande volgorde is ook een logische bouwvolgorde. Privacy en beveiliging neem je daarbij vanaf het begin mee.

| Volgorde | Functie | Wat moet er minimaal in? | Status |
|---|---|---|---|
| 1 | Registreren en inloggen | Aanmelden via e-mail met verificatie; inloggen, uitloggen en dubbele accounts op hetzelfde e-mailadres voorkomen. Kies één loginmethode. | ✅ Inloggen met een e-mail-link (Supabase) |
| 2 | Profiel aanmaken en wijzigen | Weergavenaam, woonplaats/regio, talen, ervaringsniveau en voorkeursafstand. Foto en korte bio optioneel. | ✅ Klaar 2026-11-27, inclusief de profielfoto (eigen uitsnede, zichtbaarheid volgt het profiel) |
| 3 | Aangeven waarvoor je een buddy zoekt | Samen trainen, reizen of verblijf delen. Eenvoudige voorkeuren voor taal en geslacht. | ✅ Klaar 2026-11-20: talen als vaste lijst (een of meer kiezen), filter "Alleen wie een taal met mij deelt" en voorkeur voor het geslacht van je buddy |
| 4 | Wedstrijden bekijken en zoeken | Wedstrijdlijst met naam, datum, plaats, land, afstand en link naar de organisator. Basisfilters op datum, locatie en afstand. | ✅ Filters op datum, locatie en afstand; afstandscategorieën staan in tabellen. Aanvulling 2026-12-18: openbare kalender op de landingspagina met aantal deelnemers, getest 2026-12-18 |
| 5 | Eigen wedstrijden selecteren | ‘Ik doe mee’, overzicht van eigen wedstrijden en per wedstrijd aangeven of je een buddy zoekt. Meerdere wedstrijden mogen selecteren. | ✅ Overzicht ‘Mijn wedstrijden’ op Home, met buddy-schakelaar |
| 6 | Buddy’s voor dezelfde wedstrijd bekijken | Alleen beschikbare en toegestane profielen tonen; profiel openen en filteren op bijvoorbeeld taal en buddydoel. Een duidelijke melding als er nog niemand is. | ✅ Profiel in een popup; filters op taal, buddydoel, niveau en geslacht |
| 7 | Buddyverzoek sturen en beantwoorden | Verzoek versturen, accepteren of afwijzen; status van verzoeken bekijken en een verbinding verbreken. | ✅ Versturen, accepteren, afwijzen, intrekken en verbreken getest |
| 8 | Eén-op-één berichten | Werkende tekstchat na wederzijdse acceptatie, met berichtgeschiedenis en tijdstempels. | ✅ |
| 9 | Privacy en veiligheid | Profiel zichtbaar/verborgen zetten, contact beperken, gebruiker blokkeren en profiel of bericht melden. De genoemde optie ‘alleen zichtbaar voor vrouwen’ hoort hier als je die aanbiedt. | ✅ Klaar 2026-11-20: verbergen, zichtbaar voor (iedereen/vrouwen/mannen), contact beperken, blokkeren en melden (met optie om meteen te blokkeren). "Zichtbaar voor" werkt op basis van het zelf ingevulde geslacht en is pas sluitend met de identiteitscontrole (punt 31) |
| 10 | Accountinstellingen | Eigen gegevens en voorkeuren aanpassen en account verwijderen. | ✅ Gegevens aanpassen en account verwijderen (markering `is_deleted`) klaar. Verbergen en herstellen getest via Supabase. De knop en de melding bij opnieuw inloggen zijn nog niet met een tweede account getest |
| 11 | Eenvoudig beheerpaneel | Gebruikers en wedstrijden beheren, matches bekijken, meldingen behandelen en accounts blokkeren/verbergen. | ✅ Klaar 2026-11-27. Beheerders, de tabs Stamtabellen (11a) en Gebruikers (11b) op 2026-11-20; Wedstrijden (11c), Matches (11d) en Meldingen (11e) op 2026-11-27. Alles getest |
| 12 | Uitleg en ondersteuning | Korte introductie, eenvoudige FAQ en een contact- of feedbackmogelijkheid. | ✅ Klaar 2026-11-27: pagina `/help` (uitleg, FAQ, contactformulier, ook zonder inloggen), footer met Hulp/Contact, beheertabs Contact en FAQ. De FAQ-teksten zijn een concept van Claude en moeten inhoudelijk worden nagelezen |
| 13 | Basisinzicht in gebruik | Aantal registraties, deelnemers per wedstrijd, buddyverzoeken en geaccepteerde matches. | ✅ Klaar 2026-11-27: beheertab Inzicht met een instelbare periode, tegels, het verloop, de uitval en een tabel per wedstrijd |

Mijn aanvulling op de basic: eenvoudige meldingen bij een buddyverzoek, acceptatie en nieuw bericht. Notificaties staan in het document vooral bij de latere app, maar zonder een melding kunnen de eerste contacten gemakkelijk stilvallen. — **Status: 🟡** Meldingen in de app zijn klaar (2026-11-27, variant A: belletje, elke minuut verversen). Nog niet gebouwd: e-mail (variant B, wacht op de eigen SMTP) en pushmeldingen (variant C, bij punt 43).

De basis moet bovendien goed werken op een telefoon. Beveiligde toegang tot gegevens, back-ups, foutrapportage en herstelmogelijkheden zijn technische voorwaarden voor deze versie.

Wat ik binnen de basic bewust eenvoudig zou houden:

- Matching begint met dezelfde wedstrijd + voorkeuren + zelf kiezen. Een ingewikkelde matchscore is nog niet nodig.
- Wedstrijden voeg je aanvankelijk zelf via het beheer toe. Een kleine, goede kalender is voldoende.
- Reizen en verblijf delen zijn eerst profielvoorkeuren. Er hoeft nog geen boekings- of reissysteem achter te zitten.
- Chat moet echt functioneren. De in het document genoemde dummychat is alleen bruikbaar voor een demonstratie.

## 2. Direct daarna — de basis aantrekkelijker en effectiever maken

Deze functies helpen gebruikers sneller iemand te vinden en terug te komen.

| Prioriteit | Functie uit het document | Mijn advies | Status |
|---|---|---|---|
| 14 | Groepen per wedstrijd | Eerste grote uitbreiding. Gebruikers kunnen vragen stellen over vervoer, verblijf en voorbereiding. Het document noemt starten bij meer dan tien deelnemers per event. | ⏳ |
| 15 | Deelnemersaantal per wedstrijd | Laat zien waar al activiteit is en waar iemand aansluiting kan vinden. | ⏳ |
| 16 | Zelf een wedstrijd voorstellen | Gebruiker dient een wedstrijd in; beheer controleert die vóór publicatie. | ⏳ |
| 17 | Uitgebreidere buddyfilters | Reisstijl, trainingsvoorkeur en regio/zoekafstand. Voeg filters toe zodra er voldoende aanbod is. | ⏳ |
| 18 | PR’s op het profiel | Zwemmen 1.000 m, fietsen 40 km, lopen 5 en 10 km; optioneel en standaard verborgen. | ✅ |
| 19 | Betere onboarding | Stapsgewijze profielinvoer, voortgangsbalk, tooltips en eerste buddysuggestie. | ⏳ |
| 20 | Nederlands en Engels | Voor een Nederlandse pilot kan één taal volstaan. Bouw de tweede taal vóór een internationale pilot. | ✅ |
| 21 | Naam zoeken en vindbaarheid instellen | Gebruikers kunnen bekenden vinden, met controle over hun eigen zoekbaarheid. | ⏳ |
| 22 | Praktische wedstrijdinformatie | Eventchecklists, voedingstips, informatie over verblijf, vervoer en lokale omstandigheden. | ⏳ |
| 23 | Uitgebreidere analyse en feedback | Zien waar gebruikers afhaken, of zij terugkomen en of buddycontact daadwerkelijk iets oplevert. | ⏳ |
| 24 | Aanvullende loginmogelijkheden | Google of andere sociale login naast de gekozen e-mailmethode. | ⏳ |

Wedstrijdgroepen zou ik dus vóór de marktplaats bouwen. Ze versterken precies de reden waarom iemand zich bij TriBuddy aanmeldt. Ook iemand die nog geen persoonlijke buddy heeft gevonden, kan daar al meedoen.

## 3. Daarna — community en aanvullende gebruikswaarde

| Prioriteit | Functie uit het document | Waarom later? | Status |
|---|---|---|---|
| 25 | Trainingsbuddy’s zoeken buiten wedstrijden | Interessante uitbreiding, maar vraagt een eigen zoekroute op regio, niveau en trainingsvoorkeur. | ⏳ |
| 26 | Groepen en groepschat per regio | Waardevol zodra lokaal voldoende gebruikers actief zijn. | ⏳ |
| 27 | Favoriete gear op het profiel | Atleten tonen welke fiets, schoenen, bril, horloge en andere materialen zij gebruiken. | ⏳ |
| 28 | Gearreviews en materiaalervaringen | Beoordelingen en gebruikstips, eventueel gekoppeld aan een productdatabase. | ⏳ |
| 29 | Marktplaats voor verkopen en ruilen | Eigen advertenties en contact tussen koper en verkoper. Eerst zonder geïntegreerde betaling. | ⏳ |
| 30 | Buddyreviews en buddy-score | Pas zinvol nadat echte ontmoetingen plaatsvinden; vraagt ook beheer van onterechte beoordelingen. | ⏳ |
| 31 | Identiteitscontrole en verified badge | Uitbreiding voor vertrouwen, afzonderlijk van de e-mailverificatie uit de basic. | ⏳ |
| 32 | Veiligheids- of EHBO-certificaten | Optionele profielvermelding met een duidelijke manier van controleren. | ⏳ |
| 33 | Trainingslogboek | Notities, trainingen en doelen bijhouden. | ⏳ |
| 34 | Uitgebreide hulp | Uitlegvideo’s, interactieve rondleiding die je opnieuw kunt starten, live support of communityforum. | ⏳ |
| 35 | Ambassadeurspagina’s en coördinatiegroep | Ondersteuning van ambassadeurs per regio of wedstrijd. | ⏳ |
| 36 | Dark mode | Visuele uitbreiding met beperkte invloed op de kernwaarde. | ⏳ |

De marktplaats wordt in het document ook als mogelijke vroege uitbreiding genoemd. Ik zou die later plaatsen: advertenties, zoekfuncties, misbruikmeldingen en beheer vormen samen een behoorlijk tweede product.

## 4. Pas bij bewezen gebruik — premium, app en koppelingen

| Prioriteit | Functie of optie uit het document | Invulling | Status |
|---|---|---|---|
| 37 | Geavanceerde matching | Matching op tempo, PR’s, afstand, gear en uitgebreidere voorkeuren. | ⏳ |
| 38 | Premium abonnement | Betaalde extra’s en beheer van abonnementen. Freemium, jaarlijkse bijdrage en donaties worden als opties genoemd. | ⏳ |
| 39 | Premium voordelen | Bijvoorbeeld hotelgidsen, uitgebreidere filters of buddyprioriteit. Eerst toetsen waarvoor gebruikers willen betalen. | ⏳ |
| 40 | Affiliate-links | Verwijzingen naar gear, voeding, reisbagage en accommodatie. | ⏳ |
| 41 | Sponsoring en advertenties | Sponsorvermeldingen, partneracties, kortingscodes en gerichte advertenties. | ⏳ |
| 42 | Betalingen | Stripe/Mollie voor abonnementen, eventueel later voor marktplaatsfuncties. | ⏳ |
| 43 | iOS- en Android-app | Profiel, zoeken, chat, notificaties en locatiegebonden tips. Eerst de mobiele website bewijzen. | ⏳ |
| 44 | Koppelingen met sportplatforms | Strava, TrainingPeaks en Final Surge; import van relevante sport- of trainingsgegevens. | ⏳ |
| 45 | Externe evenementenkalenders | Kalenderintegraties met wedstrijdorganisaties. | ⏳ Voorbereid bij 11c: `events.source` + `external_id` (samen uniek) en `updated_at`. De API zelf (bijv. een Edge Function) moet nog gebouwd worden |
| 46 | Externe groepskanalen | Eventueel koppelen aan Discord of Slack. | ⏳ |
| 47 | Verdere internationalisering | Extra talen, regionale onboarding en lokale content. | ⏳ |
| 48 | Uitgebreide dashboards | Retentie, uitval, tevredenheid, marketingconversie, omzet en gebruik van de marktplaats. | ⏳ |
| 49 | Platform voor clubs of organisatoren | — | ⏳ |
| 50 | AVG: bewaartermijn verwijderde accounts | Accounts worden nu alleen gemarkeerd als verwijderd (`is_deleted`), zodat herstel mogelijk is. Vastleggen hoe lang die gegevens bewaard worden, en daarna definitief verwijderen of anonimiseren (ook chatberichten en matches). Het recht op vergetelheid regelen: een verzoek tot direct definitief verwijderen. Dit opnemen in de privacyverklaring. Aanvulling 2026-11-27: ook oude meldingen (tabel `notifications`) automatisch opruimen, bijvoorbeeld gelezen meldingen na een vaste termijn. | ⏳ (toegevoegd 2026-11-20) |
| 51 | Schorsen/verwijderen tijdens een actieve sessie | Een schorsing of verwijdering werkt nu pas door als de app opnieuw laadt; tot dan kan de gebruiker de app nog gebruiken (voor anderen is hij wel al onzichtbaar). In de database schrijfacties van geschorste of verwijderde accounts tegenhouden (berichten, buddyverzoeken, aanmelden) en de app de markering af en toe opnieuw laten controleren. | ⏳ (toegevoegd 2026-11-27) |
| 53 | Wedstrijden importeren uit CSV | In de beheertab Wedstrijden een lijst wedstrijden in één keer inlezen (bijv. de IRONMAN-kalender), met een voorbeeld vooraf en controle op fouten en dubbelen. Geïmporteerde wedstrijden krijgen de status Concept. | ✅ Klaar en getest 2026-12-18 met `001_IRONMAN_Events_Test4.csv` en `Tri-Buddy_Events_Complete.csv`; scripts `import-countries.sql`, `countries-all.sql` en `distance-categories-extra.sql` gedraaid (toegevoegd 2026-12-18) |
| 54 | Verhalen | Leden schrijven eigen verhalen (Mijn verhalen) met een editor zoals in WordPress; een beheerder keurt ze goed voor publicatie. Uitgelichte verhalen verschijnen op de landingspagina. | ✅ Klaar en getest 2026-12-18 (stap 1–3 en het herstel van de omslagfoto). Open: de meldingen aan de auteur nog testen; dat wacht op de eigen mailserver (SMTP, accountgegevens volgen) vanwege de limiet op inlogmails (toegevoegd 2026-12-18) |
| 55 | Persoonlijke homepage en navigatie | Dashboard-voorstel (`TriBuddy_dashboard_voorstel_Hans.pdf`): een persoonlijke homepage, de navigatie Home / Racebuddy / Kalender / Community en een profielmenu. Later een homepage die meegroeit (H3) en dashboard-modules (H4). | 🔧 H5 en H1 gebouwd 2026-12-18, nog testen. H3 en H4 volgen. Open vraag: dezelfde stijl ook op andere pagina's (na het testen) (toegevoegd 2026-12-18) |

## TBD — nog in te plannen

Ideeën die nog geen plek in de fasering hebben. Eerst bespreken en inplannen.

| Prioriteit | Functie of optie | Invulling | Status |
|---|---|---|---|
| 52 | Chat tussen beheerder en gebruiker | Een gesprek tussen een beheerder en een gebruiker in de app, bijvoorbeeld om een melding of contactbericht af te handelen of een gebruiker te informeren. Nu gaat antwoorden alleen per e-mail (punt 12). Raakt aan punt 34 (live support) en aan meldingen/notificaties. Uitwerking nog te bepalen: wie start het gesprek, koppeling aan melding of contactbericht, zichtbaarheid voor andere beheerders, bewaartermijn (punt 50). | ⏳ (toegevoegd 2026-11-27) |

## Gemaakte keuzes

Per punt de besluiten die tijdens het bouwen zijn genomen, met datum. SQL-scripts staan in `From_Claude/`.

### Algemeen — standaard voor popups (2026-11-27)
- De kopregel van elke popup (titel en ✕) blijft bovenaan staan als je scrollt.
- De hoofdactie (Opslaan, Melden …) staat in de kopregel, naast het kruisje.
- Onderaan staat geen Annuleren of Sluiten: dat doet het kruisje.
- Onderaan staan alleen acties die je niet per ongeluk wilt raken, zoals Verwijderen of Verbinding verbreken. Zo staan ze ver van Opslaan.
- Meldingen (fout of gelukt) staan onder de kopregel, zodat ze ook na scrollen zichtbaar zijn.
- Het onderdeel is `src/components/ui/Dialog.jsx` (met `actions` en `notice`). Een voorbeeld staat in de stijlgids op `/ui`, onder "Popup (standaard)".
- Toegepast op: de eventpopup en de meldingpopup in het beheer, en het meldvenster voor gebruikers. Alle andere popups hebben de vaste kopregel ook.

### 1 — Registreren en inloggen (2025/2026)
- Eén loginmethode: e-maillink (magic link / OTP) van Supabase.
- `users.id` is gelijk aan het id van de inlog (`auth.users`), maar er is geen database-koppeling (foreign key) tussen beide. Bij punt 10 is bewust gekozen voor een markering in plaats van een koppeling.

### 2 — Profielfoto (2026-11-27)
- De foto staat in een privé opslagmap `avatars` van Supabase Storage (maximaal 1 MB, alleen JPEG), in `<user-id>/<naam>.jpg`. Welke foto bij wie hoort, staat in de tabel `profile_photos`.
  - Gekozen voor een aparte tabel in plaats van een kolom in de view `public_profiles`: zo blijft die view ongemoeid.
- Zichtbaarheid: een foto is alleen te zien voor wie ook het profiel mag zien (`profile_visible_to`, punt 9), voor de gebruiker zelf en voor beheerders. Een openbare map is afgewezen.
  - De app haalt per scherm in één keer tijdelijke links op (1 uur geldig) en onthoudt die. "Geen foto" wordt 5 minuten onthouden.
- Uploaden: je kiest een jpg, png of webp tot 10 MB. Daarna snij je zelf een vierkant uit (slepen of pijltjestoetsen om te verschuiven, een schuifje om te zoomen), met een rond kader zoals de foto in de app verschijnt. Een automatische uitsnede uit het midden is afgewezen.
  - De browser maakt er een JPEG van 512×512 van. Er blijven daardoor geen EXIF-gegevens (zoals locatie) achter.
  - Bij elke upload komt er een nieuwe bestandsnaam, en de oude foto wordt opgeruimd.
- Zonder foto: een algemeen grijs silhouet-icoon. Initialen zijn afgewezen.
- De foto verschijnt:
  - groot in de profielpopup van een deelnemer;
  - als klein rondje in de lijst met deelnemers, bij je buddy's en in de chat;
  - in de gebruikerspopup van het beheer.

  In de gebruikerslijst van het beheer staat bewust geen foto.
- Beheer: de actie "Foto verwijderen" in de gebruikerspopup (reden verplicht). `admin_remove_photo()` haalt de koppeling weg en schrijft `remove_photo` in het logboek. Het bestand zelf verwijdert de app via de opslag, omdat Supabase geen directe verwijdering via SQL toestaat.
- `ConfirmDialog`: de knoppen versturen geen formulier meer (`type="button"`), omdat het fotogedeelte binnen het profielformulier staat.
- Script: `profile-photos.sql`.

### 3 — Aangeven waarvoor je een buddy zoekt (2026-11-20)
- Talen staan als vaste lijst in de tabel `languages`, zodat er gematcht kan worden. Vrije tekst werkte daar niet voor.
  - Codes volgen ISO 639-1 (`nl`, `de`, `fr`, …), niet de landcodes van autostickers. Een land is niet altijd één taal: B, CH en A laten dat zien.
  - In de app verschijnt een taal als gewoon lichtblauw label met de naam, in dezelfde stijl als de afstandscategorieën. Een ovale sticker met de code is geprobeerd, maar afgewezen: niet mooi en een te groot blok.
  - Op de profielpagina kies je talen met een keuzelijst "Taal toevoegen…". Daarin staan alleen de talen die je nog niet hebt gekozen. Je gekozen talen staan eronder als labels; met ✕ verwijder je er een.
  - Startvulling: 41 Europese talen (nl en de fr es it pt pl cs sk sl hr sr bs mk bg ro hu el sq da sv no fi is et lv lt ga cy mt lb ca eu gl fy rm uk be ru tr).
  - Namen (NL/EN) staan sinds punt 11a in de tabel zelf (`label_nl`, `label_en`). Een nieuwe taal voeg je toe in Beheer → Stamtabellen. Een taal niet meer aanbieden: zet `is_active` uit.
  - Een gebruiker kiest één of meer talen. Die staan in de koppeltabel `user_languages`. De talen van anderen zijn alleen leesbaar als je hun profiel mag zien (dezelfde regel als bij punt 9).
  - De oude tekstkolom `users.languages` is verwijderd. Er hadden nog geen gebruikers talen ingevuld; het script controleert dat voordat het de kolom weghaalt.
- Matchen: geen harde voorwaarde. Bij Deelnemers gebruikt het taalfilter de vaste lijst, en er is een vinkje "Alleen wie een taal met mij deelt" (standaard uit).
- Voorkeur voor het geslacht van je buddy (`users.buddy_gender_pref`: geen voorkeur / man / vrouw) is privé. Het geslachtsfilter bij Deelnemers start op die voorkeur, maar je kunt het altijd aanpassen. Het is geen blokkade.
- Script: `languages.sql`.

### 4 — Wedstrijden bekijken en zoeken (2026-11-20)
- Datum: velden Van en Tot. Afgelopen wedstrijden staan standaard niet in de lijst; het vinkje "Toon afgelopen wedstrijden" laat ze zien.
- Locatie: sinds punt 11c een keuzelijst voor het land (alleen landen waar wedstrijden zijn) plus een zoekveld voor de plaats. Landen staan in de stamtabel `countries` (ISO-codes). Eerst was het één zoekveld, omdat de landnamen niet eenduidig waren ("NL" en "Nederland").
- Afstand: vaste categorieën in tabellen, zodat ze onderhoudbaar zijn. Een vaste lijst in een check-constraint is afgewezen.
  - Tabellen: `distance_groups`, `distance_categories` (met `sort_order`, `is_active`) en de koppeltabel `event_distance_categories`. Iedereen mag lezen; schrijven gaat via Supabase.
  - Namen (NL/EN) staan sinds punt 11a in de tabellen zelf (`label_nl`, `label_en`), te onderhouden in Beheer → Stamtabellen.
  - Een wedstrijd kan meerdere categorieën hebben. De vrije tekst in `events.distance` blijft staan als omschrijving.
  - Script: `events-distance-categories.sql`.
- De lijst toont alleen zichtbare wedstrijden (`is_visible = true`) met de status `published`, en sinds punt 11c ook `cancelled` (met het label "Geannuleerd").
- Open: TRI HARD heeft nog geen categorie. (Opgelost bij 11c: "Mijn wedstrijden" toont geen concepten of onzichtbare wedstrijden meer, omdat de toegangsregels die alleen aan beheerders laten zien.)

**Aanvulling 2026-12-18 — openbare kalender op de landingspagina**
- Het blok "Vind je wedstrijd" op de landingspagina (vóór inloggen) toont nu echte wedstrijden. Eerst was het een vaste plaatshouder.
- Inhoud:
  - komende wedstrijden met de status `published` of `cancelled` die zichtbaar zijn (zelfde regels als de lijst na inloggen);
  - per 10, met de knop "Toon meer";
  - per wedstrijd: datum, naam, plaats en land, aantal TriBuddy deelnemers en de afstandscategorieën.
- Zoeken op naam, plaats en land. De afstandskeuze heeft dezelfde categorieën als de lijst na inloggen, gegroepeerd per sport. De drie vaste opties (sprint / olympisch / half-heel) zijn vervallen.
- Een klik op een wedstrijd gaat naar de inlogpagina, met de regel "Log in om deelnemers en buddy's te zien". Details en deelnemers blijven alleen voor ingelogde gebruikers.
- Aantal deelnemers ("12 TriBuddy deelnemers"):
  - via de functie `public_event_participant_counts()`, die alleen een aantal per wedstrijd teruggeeft (geen namen of profielen) en ook zonder inloggen werkt;
  - het telt deelnemers waarvan het account niet verwijderd en niet geschorst is. Verborgen profielen tellen mee, omdat het aantal niet laat zien wie het zijn;
  - ontbreekt de functie, dan toont de lijst geen aantallen.
- De sectie laadt de gegevens zelf (wedstrijden, landen, afstandsgroepen en -categorieën), omdat de stamtabellen in de app alleen na inloggen geladen worden.
- Let op: geïmporteerde wedstrijden (punt 53) staan op Concept en verschijnen pas na publiceren.
- Script: `public-participant-counts.sql`.

### 5 — Eigen wedstrijden selecteren (2026-11-20)
- Het overzicht "Mijn wedstrijden" staat op de Home-pagina, niet als aparte tab of menu-item.
- Per komende wedstrijd een eigen buddy-schakelaar in het overzicht.
- Afgelopen wedstrijden staan onderaan onder "Afgelopen", zonder schakelaar.

### 6 — Buddy's voor dezelfde wedstrijd bekijken (2026-11-20)
- Een profiel opent in een popup, met daarin dezelfde buddy-knop als in de lijst.
- Iedereen blijft zichtbaar. Het filter "Alleen wie een buddy zoekt" (buddy-schakelaar voor die wedstrijd aan) staat standaard aan.
- Filters op taal, buddydoel, niveau en geslacht. Wie het geslacht niet openbaar maakt, valt weg bij het geslachtsfilter.
- De popup toont alles wat de view `public_profiles` vrijgeeft, met leeftijd in plaats van geboortedatum.
- Een aparte melding als niemand aan de filters voldoet, met de knop "Filters wissen".
- Extra: op de detailpagina een link "← Alle events" (gaat altijd naar `/events`).

### 7 — Buddyverzoek sturen en beantwoorden (2026-11-13)
- Afwijzen: de aanvrager ziet "Afgewezen" en kan voor die wedstrijd geen nieuw verzoek sturen.
- Verbreken: de status wordt `ended`, de berichten blijven in de database en het is definitief voor dat paar en die wedstrijd.
- Intrekken: de aanvrager kan een openstaand verzoek intrekken (`withdrawn`) en daarna opnieuw sturen.
- Afwijzen en verbreken vragen om bevestiging in een eigen venster (niet het standaardvenster van de browser).
- Script: `matches-status.sql`.

### 8 — Eén-op-één berichten (2026-11-13)
- Tijdstempels: van vandaag alleen de tijd, van eerdere dagen datum en tijd.

### 9 — Privacy en veiligheid (2026-11-20)
- Profiel verbergen (`users.is_hidden`): je staat niet meer in deelnemerslijsten en nieuwe mensen kunnen je geen verzoek sturen. Bestaande buddy's en chats blijven werken.
- Zichtbaar voor (`users.visible_to`): Iedereen / Alleen vrouwen (V) / Alleen mannen (M). De controle gebruikt het echte geslachtsveld van de kijker, ook als die het niet openbaar maakt. Wie "-" heeft ingevuld, ziet profielen met een beperking niet.
  - Beperking: iedereen vult het geslacht zelf in en niemand controleert het. Het is pas sluitend met de identiteitscontrole (punt 31).
- Een bestaande buddy-relatie gaat vóór verbergen en zichtbaar-voor: een openstaand verzoek, een verbinding, maar ook een afwijzing of verbreking (alleen een ingetrokken verzoek telt niet). Na een test op 2026-11-20 is bewust besloten dit zo te laten.
- Contact beperken: het bestaande vinkje "Ik sta open voor een buddy" (`open_for_buddy`) is de hoofdschakelaar. Staat het uit, dan kan niemand je een verzoek sturen; de database dwingt dat af.
- Blokkeren: alleen geen contact. Jullie zien elkaar nog wel in lijsten, maar verzoeken en berichten worden geweigerd.
  - Een bestaande verbinding blijft staan; de chat gaat op slot. Na deblokkeren kan de chat weer verder.
  - Wie geblokkeerd is, krijgt een algemene foutmelding en ziet de knop "Connect" niet meer. Technisch kan iemand via de API afleiden dat hij geblokkeerd is; die afweging is geaccepteerd.
  - Deblokkeren gaat via de profielpagina.
- Melden: van een profiel en van een chatbericht, met een reden en een optionele toelichting.
  - De redenen staan in de tabel `report_reasons` (onderhoudbaar). Sinds punt 11a staan de namen ook in die tabel (`label_nl`, `label_en`).
  - Meldingen worden opgeslagen in `reports`, met de status `open` / `in_progress` / `resolved` / `dismissed`. Tot het beheerpaneel (punt 11) bekijk je ze in Supabase.
  - In het meldvenster kun je ook meteen blokkeren: het vinkje "{naam} blokkeren", standaard uit, met de uitleg van blokkeren erbij. Eerst wordt de melding opgeslagen, daarna de blokkade. Is de persoon al geblokkeerd, dan verschijnt het vinkje niet. Getest op 2026-11-20.
- Wat de database afdwingt: verborgen profielen, zichtbaarheid, "open voor buddy" en blokkades worden gecontroleerd in de view `public_profiles` en in triggers op `matches` en `chat_messages`.
- Scripts: `privacy-safety.sql` en het herstelscript `privacy-safety-fix1.sql`. Dat herstelt de view `public_profiles`, die een rechtenfout gaf (een functie in een view wordt gecontroleerd met de rechten van de gebruiker van de view). `privacy-safety.sql` is zelf ook bijgewerkt.

### 10 — Accountinstellingen (2026-11-20)
- Account verwijderen is een "zachte" verwijdering: een markering `users.is_deleted` en `deleted_at`, zodat herstel mogelijk is. Er wordt niets echt gewist.
- Er komt alleen een markering op `users`. Deelnames, matches en chats blijven staan, maar zijn onzichtbaar omdat de view `public_profiles` verwijderde gebruikers overslaat en de app rijen zonder zichtbaar profiel weglaat.
- Verwijderen gebeurt na een eenvoudig bevestigingsvenster. Daarna word je uitgelogd.
- Opnieuw inloggen met een verwijderd account: je ziet een melding en wordt uitgelogd. Herstellen kan alleen de beheerder, voorlopig via Supabase (`is_deleted = false`, `deleted_at` leeg).
- Via de app kun je de markering niet zelf zetten of terugzetten (trigger); alleen de functie `delete_my_account()` mag dat.
- AVG (bewaartermijn, definitief verwijderen) staat als punt 50 op de lijst.
- Script: `users-soft-delete.sql`.

### 11 — Eenvoudig beheerpaneel (2026-11-20)
- Een eigen pagina `/admin` met de tabs Gebruikers, Wedstrijden, Matches, Meldingen en Stamtabellen. Alleen beheerders zien de link "Beheer" in het menu.
- Beheerders staan in de tabel `admins`. Via de app kan niemand die lezen of beschrijven; je voegt een beheerder toe met SQL. De functie `is_admin()` controleert in de toegangsregels elke beheeractie. De beveiliging zit dus in de database, niet in de app.
- Blokkeren door de beheerder betekent schorsen: een eigen markering `is_suspended` met reden en datum. Een geschorste gebruiker kan niet inloggen en is voor niemand zichtbaar. Dit is terug te draaien en staat los van "verwijderd" (punt 10). (Zit in de tab Gebruikers.)
- Chats: de beheerder ziet alleen gemelde berichten, met context. Overige chats blijven privé. (Zit in de tab Meldingen; zie 11e.)
- Volgorde van bouwen: eerst stamtabellen en namen (11a), daarna Gebruikers, Wedstrijden, Matches en Meldingen.
- Stamtabellen en namen:
  - Namen van stamtabel-items staan in de database, in de kolommen `label_nl` en `label_en` per tabel. Zo zijn ze op één plek te onderhouden in het beheerscherm.
  - Schermteksten (knoppen, kopjes, uitleg, foutmeldingen) blijven in `nl.js`/`en.js`.
  - De app toont de naam in de huidige taal, anders in de andere taal, anders de code.
  - Gekozen voor kolommen in plaats van een aparte vertaaltabel: eenvoudiger. Bij een derde schermtaal (punt 47) krijgt elke stamtabel een extra kolom.
  - In de tab Stamtabellen: Talen, Afstandsgroepen, Afstandscategorieën, Meldredenen, Ervaringsniveaus en Geslacht.
  - Per rij te wijzigen: namen, volgorde, actief en (bij categorieën) de groep. Een nieuwe rij voeg je toe met een vaste code. Verwijderen kan alleen als niemand de waarde gebruikt; anders zet je hem op inactief.
  - Ervaringsniveaus (`experience_levels`) en geslacht (`genders`: M, V en "-" voor niet opgegeven) zijn nieuwe stamtabellen. `users.experience_level` en `users.gender` verwijzen ernaar.
  - "Zichtbaar voor" en de buddy-voorkeur kennen naast een geslacht de aparte waarden `all` / `any`. Een trigger controleert ze tegen de tabel `genders` ("-" telt daar niet als keuze).
- Layout van de tab Stamtabellen: per item een blok. Bovenaan staan groep (alleen bij categorieën), code, volgorde en actief; daaronder de namen NL en EN over de volle breedte. Een brede tabel is afgewezen.
- Tab Gebruikers (11b):
  - De lijst toont naam, e-mail, aangemaakt op, status (actief / verborgen / geschorst / verwijderd, plus beheerder) en de aantallen deelnames en meldingen tegen de gebruiker. Je kunt zoeken op naam of e-mail en filteren op status.
  - Acties in de popup van een gebruiker:
    - schorsen (reden verplicht) en de schorsing opheffen;
    - een verwijderd account herstellen;
    - het profiel verbergen of tonen;
    - iemand beheerder maken of de beheerrechten intrekken. Jezelf schorsen of je eigen beheerrechten intrekken kan niet.
  - Een geschorste gebruiker ziet bij het inloggen een melding zonder reden en wordt uitgelogd. De reden is alleen zichtbaar voor beheerders. Geschorste gebruikers zijn voor niemand zichtbaar, ook niet voor bestaande buddy's.
  - Logboek: elke beheeractie staat in `admin_actions` (beheerder, gebruiker, actie, reden, tijdstip) en is te zien in de popup.
  - Alle acties lopen via databasefuncties (`admin_list_users`, `admin_set_suspended`, `admin_restore_user`, `admin_set_hidden`, `admin_set_admin`). Die controleren zelf `is_admin()`. Via de app kan niemand de schorsing zelf zetten of opheffen (trigger).
- Tab Wedstrijden (11c, 2026-11-27):
  - Landen: een nieuwe stamtabel `countries` (ISO 3166-1, twee hoofdletters, met Europese landen gevuld). `events.country` en `users.country_code` verwijzen ernaar. Bestaande waarden zijn omgezet ("Nederland" → NL). Landen staan ook in de tab Stamtabellen. In het profiel is "Landcode" een keuzelijst "Land" geworden. Overal wordt de landnaam getoond in plaats van de code.
  - Status: `draft` (concept), `published` (gepubliceerd) of `cancelled` (geannuleerd), plus `is_visible`. Beide zijn verplicht. Een nieuw event is standaard een concept.
  - Wie geen beheerder is, ziet alleen gepubliceerde en geannuleerde, zichtbare events. Beheerders zien alles en mogen toevoegen en wijzigen.
  - Geannuleerd: het event blijft in de lijst staan met het label "Geannuleerd". Aanmelden kan niet meer (een trigger dwingt dat af), afmelden mag wel. De buddy-schakelaar verdwijnt.
  - De kolom `type` (vrije tekst) is verwijderd. De sport volgt uit de gekoppelde afstandscategorieën (`distance_groups`), zodat niets dubbel staat. De vrije tekst `distance` blijft staan als omschrijving.
  - De lijst in het beheer toont datum, plaats, land, bron, status, zichtbaarheid en het aantal deelnemers en matches (via `admin_event_counts()`). Je kunt zoeken op naam, plaats of organisator, filteren op status of verborgen, en kiezen voor "toon afgelopen".
  - Nieuw en bewerken gaan in een popup met naam, datum, status, plaats, land, organisator, website (alleen http/https), de afstandsomschrijving en vinkjes voor de afstandscategorieën per groep (inactieve zijn gemarkeerd). Direct onder de naam staat het vinkje "Verbergen voor gebruikers" (aangevinkt = `is_visible = false`); gekozen boven een vinkje "Zichtbaar", omdat de melding bij verwijderen naar "verbergen" verwijst.
  - Verwijderen kan alleen zonder deelnemers en matches, via `admin_delete_event()`. Anders annuleer of verberg je het event.
  - Voorbereiding op een API (punt 45):
    - `source` geeft de herkomst aan: standaard `admin`, later bijvoorbeeld `api` of de naam van een partner.
    - `external_id` is het id bij die bron. `source` en `external_id` zijn samen uniek, zodat dezelfde aanlevering het event bijwerkt in plaats van een dubbele te maken.
    - `updated_at` wordt automatisch bijgewerkt.
    - Wat via de API binnenkomt, is eerst een concept. Een beheerder publiceert het.
  - Scripts: `admin-events.sql` en `events-source.sql`.
- Tab Matches (11d, 2026-11-27):
  - Alleen bekijken. Een actie "match beëindigen door de beheerder" voegt weinig toe: gebruikers kunnen zelf verbreken, blokkeren en melden, en de beheerder kan schorsen. Blijkt die actie bij het afhandelen van meldingen toch nodig, dan komt ze bij 11e.
  - De lijst toont per match "aanvrager → ontvanger" (met de labels verwijderd of geschorst), het event, de datum van het verzoek, wanneer de status is gewijzigd, het aantal chatberichten en de status. Je kunt zoeken op naam of event en filteren op status en event.
  - Van de chat ziet de beheerder alleen het aantal berichten, niet de inhoud.
  - Een klik op een naam opent de gebruikerspopup (zoals in de tab Gebruikers, met acties en logboek). Een klik op het event opent de eventpopup (zoals in de tab Wedstrijden). Een link naar de openbare eventpagina is afgewezen als niet logisch.
  - Nieuwe kolom `matches.status_changed_at`, die een trigger bij elke statuswijziging vult. Bestaande matches hebben hem leeg.
  - De gegevens komen uit `admin_list_matches()` (alleen voor beheerders).
  - Script: `admin-matches.sql`.
- Tab Meldingen (11e, 2026-11-27):
  - De lijst staat standaard op "Te behandelen" (open en in behandeling), met de oudste eerst, zodat niets blijft liggen. Andere statussen kies je met het filter: open, in behandeling, afgehandeld, niet terecht of alle. Je kunt zoeken op de naam van de melder of de gemelde.
  - Per melding zie je de gemelde gebruiker, de reden, de melder, de datum, de soort (profiel of bericht) en de status.
  - In de popup:
    - de gegevens van de melding; een klik op de melder of de gemelde opent de gebruikerspopup;
    - de toelichting van de melder;
    - bij een bericht de chatcontext;
    - het afhandelen: status en notitie.
  - Chatcontext: het gemelde bericht (rood omrand) met 5 berichten ervoor en 2 erna, uit dezelfde chat. Gekozen boven alleen "ervoor": zo zie je ook hoe er direct op werd gereageerd. De overige chats blijven privé.
  - Afhandelen: de status en een notitie, die alleen beheerders zien. Bij elke wijziging worden `handled_by` en `handled_at` vastgelegd (te zien als "Laatst behandeld").
  - Verbinding verbreken vanuit een melding van een bericht: de match wordt `ended` (dit kan alleen bij een openstaande of geaccepteerde match), met een optionele reden. Het komt in het logboek van beide gebruikers (`end_match`). De statustrigger van matches heeft daarvoor één uitzondering, die alleen geldt via `admin_end_match()`.
  - Bij het openen van een melding worden eerst de actuele gegevens opgehaald. De match kan namelijk intussen buiten de tab zijn verbroken; dan verschijnt de knop niet meer. De database weigert het verbreken van een afgesloten match sowieso.
  - Er zijn meerdere meldingen over dezelfde verbinding: de popup toont dan "Er zijn N andere meldingen over deze verbinding (M te behandelen)".
  - Niet gekozen: een gemeld bericht verbergen (daarvoor zou een kolom op `chat_messages` nodig zijn, plus filteren in de chat).
  - Functies: `admin_list_reports`, `admin_report_context`, `admin_set_report_status` en `admin_end_match` (alle met een controle op `is_admin()`).
  - Script: `admin-reports.sql`.
- Scripts: `admin-masterdata.sql`, `admin-users.sql`, `admin-events.sql`, `events-source.sql`, `admin-matches.sql` en `admin-reports.sql` (oudere scripts staan in `From_Claude/oud/`).

### 12 — Uitleg en ondersteuning (2026-11-27)
- Een eigen pagina `/help`, bereikbaar met en zonder inloggen. Daarop staan:
  - "Hoe werkt TriBuddy?" in drie stappen;
  - de veelgestelde vragen (uitklapbaar);
  - een contactformulier.

  Zonder inloggen staat de pagina tussen de topbar en de footer van de landingspagina, zonder de ankerlinks, want die werken alleen op de landingspagina zelf.
- Links naar Hulp staan:
  - in de topbar van de app;
  - in een nieuwe footer onderaan de app (Hulp en Contact), ook op mobiel;
  - op de landingspagina in de topbar (desktop) en in de footer.
- FAQ: de vragen staan in de tabel `faq_items` (vraag en antwoord in NL en EN, volgorde, actief), zodat ze onderhoudbaar zijn zonder de code aan te passen. Beheerders onderhouden ze in de beheertab FAQ. Iedereen leest alleen de actieve vragen. De startinhoud (8 vragen) is een concept en moet nog inhoudelijk worden nagelezen.
- Contact gaat via een formulier dat wordt opgeslagen in de database (`contact_messages`). Antwoorden gaat buiten de app, per e-mail; in het beheer staat een mailto-link.
  - Velden: onderwerp (stamtabel `contact_topics`, te onderhouden in Stamtabellen), naam (optioneel), e-mail (verplicht; ingevuld als je bent ingelogd) en bericht. Ook de schermtaal wordt opgeslagen.
  - Het formulier werkt ook zonder inloggen. Zo kan ook iemand met een verwijderd of geschorst account contact opnemen.
  - Tegen spam:
    - lengtegrenzen en een controle op het e-mailformaat;
    - maximaal 3 berichten per e-mailadres per uur (een trigger dwingt dat af);
    - een verborgen honeypot-veld.

    Een trigger vult `user_id` en de status zelf in, zodat de afzender die niet kan vervalsen.
  - In de beheertab Contact staat de lijst standaard op "Te behandelen". De popup volgt de popup-standaard, met status (open, in behandeling, afgehandeld), een notitie en wie het behandelde.
- Het scherm "account verwijderd/geschorst" heeft de knop "Contact opnemen": die logt uit en gaat naar `/help#contact`. Dat scherm staat buiten de router, daarom gaat het niet via een gewone link.
- Algemeen: bij elke nieuwe pagina begint de app bovenaan (`ScrollToTop`). Eerst bleef de scrollpositie staan, waardoor je op een telefoon onderaan de pagina uitkwam. Een link met een anker, zoals `#contact`, scrolt naar die plek.
- Functies: `admin_list_contact_messages` en `admin_set_contact_status`.
- Script: `help-contact.sql`.

### 13 — Basisinzicht in gebruik (2026-11-27)
- Een beheertab "Inzicht", alleen voor beheerders. De cijfers komen uit databasefuncties die `is_admin()` controleren.
- De periode is instelbaar:
  - snelkeuzes: laatste 4 weken, laatste 12 weken (standaard), laatste 12 maanden en dit jaar;
  - of een eigen Van- en Tot-datum (ook in de toekomst).

  De indeling van de grafiek (per dag, week of maand) gaat automatisch naar de lengte van de periode, maar kun je ook zelf kiezen. Dagen worden geteld in de tijdzone Europe/Amsterdam.
- Tegels: nieuwe registraties, deelnames, buddyverzoeken, geaccepteerd, chatberichten, meldingen en contactberichten. Per tegel het aantal in de periode, met het totaal aller tijden en bij meldingen en contact het aantal dat nog open staat.
- Verloop: vier kleine staafgrafieken (registraties, verzoeken, geaccepteerde verzoeken, chatberichten), elk met één reeks en een eigen schaal. Eén grafiek met twee assen is bewust niet gekozen, omdat de reeksen sterk in grootte verschillen. Bij hover of focus zie je een tooltip, en voor schermlezers staat er een verborgen tabel.
- Uitval (stand van nu): het aantal verwijderde accounts, geschorste accounts en gebruikers die nooit aan een wedstrijd meededen.
- Een tabel per wedstrijd met de wedstrijddatum in de periode: deelnemers, buddyzoekers, verzoeken en geaccepteerd.
- Van de chat worden alleen aantallen geteld, geen inhoud.
- Beperking: "Geaccepteerd" telt de verzoeken uit de periode die nu `accepted` of `ended` zijn. Het precieze moment van accepteren wordt niet bewaard (`status_changed_at` houdt alleen de laatste wijziging bij). Een aparte kolom `accepted_at` kan dat later oplossen.
- Toegevoegd op verzoek van de gebruiker, naast de vier cijfers uit het plan: chatberichten, meldingen en contact, en uitval. Actieve gebruikers (laatste login) is niet gekozen.
- Functies: `admin_usage_totals`, `admin_usage_series`, `admin_usage_events` en het hulpje `local_date`.
- Script: `usage-stats.sql`.

### Aanvulling basic — meldingen (2026-11-27)
- Er zijn drie mogelijke varianten:
  - A: alleen in de app;
  - B: plus e-mail;
  - C: pushmeldingen.

  Gekozen is eerst A. B volgt voor buddyverzoek en acceptatie zodra de eigen SMTP er is; voor chatberichten pas met een limiet of een samenvatting. C hoort bij punt 43 (app).
- Meldingen bij:
  - een nieuw buddyverzoek (voor de ontvanger);
  - geaccepteerd en afgewezen (voor de aanvrager);
  - verbroken (voor de ander; verbreekt de beheerder, dan voor allebei, steeds met de naam van de buddy);
  - een nieuw chatbericht.

  Een ingetrokken verzoek haalt de ongelezen verzoek-melding weer weg.
- Chat: één ongelezen melding per gesprek, die bij elk nieuw bericht wordt bijgewerkt ("3 nieuwe berichten van …"). Een gesprek openen zet de meldingen ervan op gelezen.
- Meldingen ontstaan alleen via triggers in de database, zodat de app ze niet kan vervalsen. Iedereen leest alleen de eigen meldingen. Gelezen zetten gaat via `mark_notifications_read` en `mark_match_notifications_read`.
- In de app:
  - een belletje in de topbar (ook op mobiel) met het aantal ongelezen meldingen;
  - de app ververst elke minuut en direct bij terugkeren naar het tabblad (gekozen boven live updates);
  - een popup met de laatste 30 meldingen en "Alles gelezen" (popup-standaard).
- Een klik op een melding gaat naar het event: naar de tab Buddy Matches, of naar de tab Chat met dat gesprek geopend (`?tab=…&match=…`).
- Open: oude meldingen worden nog niet automatisch opgeruimd. Dat staat als aanvulling bij punt 50.
- Script: `notifications.sql`.

### 50 — AVG: bewaartermijn verwijderde accounts (2026-11-20)
- Toegevoegd als gevolg van de keuze voor een "zachte" verwijdering bij punt 10.

### 53 — Wedstrijden importeren uit CSV (2026-12-18)
- Knop "Importeren" in de beheertab Wedstrijden, naast "Nieuw event". Een popup (popup-standaard) met bestandskeuze, een voorbeeld en de knop "Importeer N" in de kopregel.
- Bestandsformaat: CSV in plaats van Excel, zodat er geen extra pakket nodig is. In Excel: Opslaan als → CSV UTF-8 (gewone CSV met Windows-tekenset werkt ook). Scheidingsteken ; of , wordt vanzelf herkend.
- Kolommen op naam in de kopregel: `name`, `type`, `event_date`, `distance`, `organizer`, `country`, `city`, `website`. Verplicht: `name`, `event_date`, `distance`. `type` wordt genegeerd, want de sport volgt uit de afstandscategorie.
- Controle per regel:
  - datum als JJJJ-MM-DD of D-M-JJJJ;
  - afstand (hoofdletters en spaties maken niet uit):
    - Super Sprint → `tri_supersprint`;
    - Sprint → `tri_sprint`;
    - 1/8 → `tri_eighth` (nieuw);
    - ¼ of 1/4 of Kwart → `tri_quarter` (nieuw);
    - OD of Olympic → `tri_olympic`;
    - 100 distance → `tri_100` (nieuw);
    - Half of Middle → `tri_middle`;
    - Full of 140.6 → `tri_full`.

    Het tekstveld Afstand krijgt de waarde uit het bestand;
  - land op code, Engelse of Nederlandse naam uit de stamtabel `countries`;
  - website alleen http(s).

  Regels met een fout worden niet geïmporteerd en staan met regelnummer en reden in het voorbeeld.
- Dubbelen: een wedstrijd met dezelfde naam en datum als een wedstrijd in de database wordt overgeslagen. Bijwerken van bestaande wedstrijden is bewust niet gekozen.
- Meerdere afstanden: staat dezelfde naam en datum in het bestand op meerdere regels met een andere afstand (bijv. Challenge Almere-Amsterdam: Full en Half), dan wordt dat één wedstrijd met al die afstandscategorieën. Het tekstveld wordt dan bijvoorbeeld "Full, Half" en de overige velden komen van de eerste regel. Een regel met dezelfde naam, datum én afstand telt als dubbel.
- Nieuwe wedstrijden: status Concept (`draft`), zichtbaar, `source = 'import'` (in de lijst "bron: import"), zonder `external_id`.
- Mislukt het koppelen van de afstandscategorieën nadat de wedstrijden zijn opgeslagen, dan blijven die wedstrijden zonder categorie staan; de melding zegt dat ze per wedstrijd aangevuld moeten worden.
- Landen: de stamtabel had alleen Europese landen.
  - Eerst voegde `import-countries.sql` de 29 landen buiten Europa uit de IRONMAN-lijst toe. Daarna zijn IL, AE en UZ met de hand toegevoegd via Stamtabellen.
  - Gekozen is daarna voor alle landen: `countries-all.sql` zet alle 249 ISO-landen in de stamtabel (namen uit Unicode CLDR). Bestaande landen blijven ongewijzigd. Nadeel: de landenlijst in het profiel wordt lang; het landfilter bij wedstrijden toont alleen landen met wedstrijden.
- Afstanden: 1/8 en Kwart zijn eigen categorieën geworden. Daarom zijn de namen "Sprint (1/8)" en "Olympisch (1/4)" ingekort tot "Sprint" en "Olympisch". Nieuw is ook 100 afstand.
  - Volgorde: Supersprint · 1/8 · Sprint · Kwart · Olympisch · 100 afstand · Middenafstand · Hele afstand.
- Scripts: `import-countries.sql`, `countries-all.sql`, `distance-categories-extra.sql`.

### 54 — Verhalen (2026-12-18)
- Aanleiding: de landingspagina heeft een blok "Verhalen" met links die nog nergens heen gingen. Gekozen is een eigen module, in de stijl van WordPress.
- Keuzes van de gebruiker:
  - **Iedereen schrijft:** elk ingelogd lid heeft "Mijn verhalen". Beheerders kunnen alle verhalen bewerken, verwijderen en uitlichten.
  - **Goedkeuring vooraf:** concept → ingediend → gepubliceerd, of afgewezen met een toelichting. Een auteur kan zelf niet publiceren; dat bewaakt een trigger in de database. Bewerkt een auteur een gepubliceerd verhaal, dan gaat het terug naar ingediend en staat het offline tot een beheerder het opnieuw goedkeurt.
  - **Editor:** TipTap v3 (`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, versie 3.35.2). Een eigen, eenvoudige knoppenbalk en geen Markdown-editor. Knoppen: kop, tussenkop, vet, cursief, onderstrepen, opsomming, genummerde lijst, citaat, link, scheidingslijn, ongedaan maken en opnieuw.
  - **Eén omslagfoto per verhaal.** Uitgelichte verhalen zijn openbaar (landingspagina); alle andere gepubliceerde verhalen alleen voor ingelogde leden.
- Veiligheid:
  - De inhoud wordt opgeslagen als TipTap-JSON, niet als HTML.
  - Bij het lezen zet `StoryContent.jsx` alleen bekende onderdelen om naar de weergave, zonder HTML in te voegen. Links mogen alleen http(s) of mailto zijn en openen in een nieuw tabblad (`noopener noreferrer nofollow`).
  - De database controleert titel (max. 150), intro (max. 300) en de grootte van de inhoud (max. 200 kB).
- Laadtijd: de editor wordt pas geladen bij schrijven (een apart bestand), zodat de rest van de app en de landingspagina niet zwaarder worden.
- Omslagfoto:
  - in de browser verkleind tot max. 1600 px en opgeslagen als JPEG, zodat er geen EXIF-gegevens achterblijven;
  - in de afgeschermde opslagmap `story-covers` (max. 2 MB), in de map van de auteur;
  - lezen volgt de leesregels van het verhaal. Een vervangen foto wordt opgeruimd.
- Lezen:
  - je eigen verhalen en als beheerder alles;
  - leden lezen alle gepubliceerde verhalen;
  - bezoekers zonder account alleen gepubliceerde, uitgelichte verhalen;
  - verhalen van verwijderde of geschorste accounts worden niet getoond.
- De naam van de auteur komt uit `story_author_names()`, ook als het profiel verborgen is: de auteur heeft het verhaal zelf gedeeld. De profielfoto volgt wel de gewone zichtbaarheid van het profiel.
- Schermen: menu-item Verhalen (`/stories`), een verhaal lezen (`/stories/:id`), Mijn verhalen (`/stories/mine`) en de editor (`/stories/new`, `/stories/:id/edit`).
- Bouwvolgorde:
  1. SQL, Mijn verhalen met de editor, en lezen. Klaar en getest 2026-12-18.
  2. Beheertab Verhalen (goedkeuren, afwijzen met toelichting, uitlichten, bewerken en verwijderen) en meldingen aan de auteur bij goedkeuren en afwijzen. Gebouwd 2026-12-18:
     - de tab Verhalen staat naast Wedstrijden. Het filter staat standaard op "Te beoordelen" (ingediend), met het aantal erbij;
     - een popup per verhaal met een voorbeeld zoals lezers het zien. In de kopregel staat Publiceren (bij ingediend) of Uitlichten (bij gepubliceerd);
     - afwijzen kan alleen met een toelichting voor de auteur. Een gepubliceerd verhaal kan zo ook offline worden gehaald (status afgewezen; uitlichten vervalt dan);
     - bewerken gaat in dezelfde editor. Een beheerder die het verhaal van iemand anders bewerkt, ziet alleen "Opslaan", en de status blijft gelijk;
     - verwijderen staat onderaan de popup. De auteur krijgt daarvan geen melding;
     - meldingen: `notifications` heeft een kolom `story_id` gekregen en twee soorten, `story_published` en `story_rejected`. Ze worden aangemaakt door een trigger op `stories`, met als afzender TriBuddy. Een klik op een melding gaat naar het verhaal, of bij afwijzen naar de editor met de toelichting;
     - meerdere verhalen tegelijk uitlichten mag; de landingspagina toont straks het nieuwste.
     - Script: `stories-admin.sql`.
  3. De uitgelichte kaart op de landingspagina en een openbare leespagina voor uitgelichte verhalen. Gebouwd 2026-12-18:
     - de uitgelichte kaart toont het nieuwste gepubliceerde, uitgelichte verhaal: titel, intro en de omslagfoto als achtergrond (met een donkere laag voor de leesbaarheid). "Lees het uitgelichte verhaal" gaat naar de openbare leespagina;
     - zonder uitgelicht verhaal blijft de vaste tekst staan, met een link naar inloggen;
     - de twee kaarten "Ledenverhalen" met het slot blijven ongewijzigd;
     - openbare leespagina `/stories/:id` voor bezoekers zonder account, met de topbar en footer van de landingspagina. Ze toont het verhaal, de naam van de auteur (zonder profielfoto) en een uitnodiging om lid te worden. Een verhaal dat niet uitgelicht is, geeft "alleen voor leden, log in om te lezen";
     - "← Terug naar TriBuddy" gaat naar de sectie Verhalen op de landingspagina. Getest 2026-12-18.
- Editor in Firefox (opgelost tijdens het testen van stap 1): opmaak en links kwamen soms op de verkeerde plek terecht. Drie aanpassingen:
  - de knoppen nemen de focus niet meer over, zodat de selectie in de tekst blijft;
  - een link wordt gezet op de selectie van het moment dat je op 🔗 klikte. Zonder selectie wordt een bestaande link aangepast, of wordt het adres als link ingevoegd;
  - de editorinstellingen worden één keer gemaakt, in plaats van bij elke wijziging op de pagina.
- Koppen (H2/H3) gelden altijd voor de hele alinea, net als in WordPress.
- Meldingen testen zonder tweede account: in de Supabase SQL Editor de status van een eigen verhaal wijzigen (daar is niemand ingelogd, dus de trigger ziet het als een wijziging door een beheerder).
- Bewust nog niet: afbeeldingen in de tekst, reacties of likes, een verhaal melden, en een taalkeuze per verhaal.
- Herstel 2026-12-18: als bezoeker zonder account was de omslagfoto van een uitgelicht verhaal niet zichtbaar. De leesregel voor de opslagmap gold ook voor `anon`, maar riep `is_admin()` aan, en die functie mag `anon` niet uitvoeren. `stories-covers-fix.sql` splitst de regel: één voor ingelogde gebruikers (ongewijzigd) en één voor bezoekers, zonder `is_admin()`.
- Scripts: `stories.sql`, `stories-admin.sql`, `stories-covers-fix.sql`.

### 55 — Persoonlijke homepage en navigatie (dashboard-voorstel, 2026-12-18)
- Bron: `Documentatie/TriBuddy_dashboard_voorstel_Hans.pdf`, een bespreekdocument voor Hans en Robin. Doel: de ingelogde omgeving wordt een persoonlijke homepage waar sporters graag terugkomen, in plaats van een verzameling functies.
- Gekozen: nu hoofdstuk 5 (stijl, begroeting, profielmenu) en hoofdstuk 1 (eerste versie van de homepage). Gebouwd 2026-12-18, nog niet getest.
- Navigatie:
  - Home | Racebuddy | Kalender | Community. Kalender is de wedstrijdlijst (`/events`). Community is voorlopig Verhalen (`/stories`) en krijgt later ook de marktplaats (punt 29) en groepen (punten 14 en 26).
  - Trainingsbuddy staat nog niet in het menu. Op Home staat een kaart met "Binnenkort" (punt 25 komt later).
  - Profiel, Mijn verhalen, Hulp, Beheer (alleen beheerders) en Uitloggen staan in een menu onder het profielicoon. Op mobiel heeft de tabbalk Home, Racebuddy, Kalender, Community en Profiel, en Profiel opent hetzelfde menu.
- Racebuddy (`/racebuddy`): een eigen pagina met Mijn wedstrijden (met de buddy-schakelaar) en Mijn buddy's over alle wedstrijden heen. De buddy's staan in drie groepen: verzoeken voor jou, buddy's en verstuurde verzoeken. Daarnaast een knop naar de Kalender.
- Home:
  - een begroeting die past bij het moment van de dag ("Goedemorgen, Robin!") met "Samen trainen. Samen naar de start. Samen over de finish.";
  - kaarten Racebuddy en Trainingsbuddy (binnenkort);
  - Mijn wedstrijden: aftellen naar je volgende wedstrijd;
  - Mijn buddy's: tellers;
  - "Profiel aanvullen", alleen als foto, woonplaats, land, talen of bio ontbreekt;
  - de laatst toegevoegde wedstrijden;
  - de nieuwste verhalen.

  Elke kaart geeft een concrete vervolgstap als er nog niets is, zodat er geen lege vakken zijn.
- Stijl: de Home is zo breed als de landingspagina (1240 px), met een lichtgrijze achtergrond en witte kaarten. Geen extra fotografie, alleen de omslagfoto's van verhalen (keuze van de gebruiker).
- Open vraag, bewaard voor later: dezelfde stijl ook op de andere ingelogde pagina's? De gebruiker beoordeelt dat na het testen.
- Vervolg:
  - hoofdstuk 3, een homepage die meegroeit (andere inhoud voor een nieuwe gebruiker, een actieve gebruiker en een terugkerende wedstrijdsporter). "Sporters in de omgeving" vraagt een gestructureerde locatie (punt 25);
  - hoofdstuk 4, de dashboard-modules: nieuwe wedstrijden, wedstrijdverslagen (verhalen), nieuwe leden (privacy uitwerken) en kennis & inspiratie (artikelen door beheerders). Community en Marketplace zijn eigen grote functies.
