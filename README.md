# Jargo — app

Werkplek-Nederlands voor medewerkers die de taal nog leren.

| Map | Wat | Voor wie | Tech |
| --- | --- | --- | --- |
| `web/` | Dashboard voor bedrijven **en** de API voor de app | Werkgevers (computer) | Next.js 16, Drizzle, SQLite/libSQL |
| `mobile/` | Leer-app | Medewerkers (gsm) | Expo 58 (React Native), Expo Router |

## Hoe het werkt

1. **Bedrijf** maakt een account op het dashboard. Er staat meteen een les "Veiligheid op de werkvloer" klaar.
2. Bedrijf voegt een **medewerker** toe (naam + eigen taal). Het dashboard toont een code van 6 tekens (bv. `ANK GEN`) die je kan afdrukken.
3. Medewerker opent de app, typt de code **één keer** en blijft ingelogd. Nieuwe gsm of code kwijt? Het bedrijf maakt een nieuwe code; de oude werkt dan niet meer, de voortgang blijft.
4. Bedrijf **uploadt woorden** (Excel `.xlsx`, `.csv`, `.txt` of plakken). Voor elk woord:
   - **Foto**: eerst kijken in de eigen fotobibliotheek (`images`-tabel). Staat het woord er al in, dan wordt die foto hergebruikt. Zo niet, dan zoekt de server op Wikimedia (Nederlandse/Engelse Wikipedia, daarna Commons) en bewaart de foto in de bibliotheek. Het bedrijf kan altijd een andere foto kiezen of een eigen foto uploaden.
   - **Vertaling** naar de talen van de medewerkers + voorbeeldzin + lettergrepen, via de Claude API. Ook gecachet per woord en taal: elk woord wordt maar één keer vertaald.
5. Medewerker **oefent** in rondes van ±3 minuten: nieuwe woorden bekijken en beluisteren → "luister en kies de foto" → "wat is dit?". Foute antwoorden komen aan het einde nog eens terug.
   De ronde past zich aan het (verborgen) niveau van de medewerker aan; bedrijven zien alleen een label zoals "Bezig" of "Vlot". Onderweg moet de medewerker ook **hardop** een woord en een zin zeggen (zie "Spreken" hieronder).
6. Bedrijf ziet de **voortgang**: wie oefent, oefentijd per dag, dagen op rij, moeilijke woorden, wie een duwtje nodig heeft.

## Online

Dashboard en server: https://admindashboard.jargo.be (Vercel + Turso). App: https://app.jargo.be (GitHub Pages). Hoe je dat opzet staat in [HOSTING.md](HOSTING.md).

## Starten

Je hebt Node.js 20+ nodig.

### 1. Server + dashboard (`web/`)

```bash
cd web
npm install
npm run dev     # http://localhost:3000
```

Meer is er niet nodig. `npm run dev` maakt bij de eerste keer zelf de database, de map `data/` en een **eigen, privé `JARGO_SECRET`** in `web/.env.local` (die blijft op jouw computer en staat nooit in git). Registreer daarna een bedrijf op http://localhost:3000/register.

> Een nieuw geheim of een andere database nodig? Verwijder `web/.env.local` en `web/data/` en start opnieuw. Op een echte server zet je `JARGO_SECRET` zelf (minstens 32 willekeurige tekens, bv. `openssl rand -hex 32`) en gebruik je HTTPS.

Vertalingen: zet `OPENROUTER_API_KEY` (of `ANTHROPIC_API_KEY`) in `web/.env.local`. Met `JARGO_AI_MODEL` kies je het model; standaard is dat `anthropic/claude-opus-5.5`, en daarvoor heb je tegoed op OpenRouter nodig. Een gratis model (bv. `nvidia/nemotron-3.5-super-vl:free`) werkt ook, maar vertaalt Somalisch slecht. Zonder key werkt alles, maar zonder vertalingen en voorbeeldzinnen. Klik daarna in een les op **Opnieuw proberen** om bestaande woorden alsnog te vertalen.

Vertalingen worden bewaard en nooit opnieuw gevraagd. Wissel je naar een beter model, wis dan eerst de oude vertalingen en klik op **Opnieuw proberen**:

```bash
sqlite3 web/data/jargo.db "delete from translations; delete from term_info;"
```

### 2. App (`mobile/`)

```bash
cd mobile
npm install
npx expo start
```

- **Op je eigen gsm**: installeer *Expo Go*, scan de QR-code. Zet in `mobile/.env` het adres van je computer: `EXPO_PUBLIC_API_URL=http://<wifi-ip-van-je-computer>:3000` (gsm en computer op hetzelfde wifi).
- **In de browser**: druk `w`. Draait de server niet op poort 3000, zet dan `EXPO_PUBLIC_API_URL` in `mobile/.env.local`.

## Spreken (zoals Duolingo)

De medewerker tikt op de microfoon en zegt het woord of de zin. De telefoon neemt een paar seconden op, de server zet het om naar tekst (`web/src/lib/stt.ts`) en vergelijkt dat met wat er gezegd moest worden (`web/src/lib/speech-score.ts`). Groen = gehoord, rood = gemist. Na twee pogingen hoort de medewerker het juiste antwoord en gaat het verder. "Nu niet" slaat over zonder dat het als fout telt.

- **Aanzetten**: zet `ELEVENLABS_API_KEY` (aanbevolen, Scribe) of `OPENAI_API_KEY` in `web/.env.local` en herstart de server. Zonder sleutel blijft de oefening zelf-beoordeeld ("Ik zei het" / "Goed") en telt die niet mee voor het niveau.
- **Privacy**: opnames worden niet opgeslagen, niet op de server en (na de controle) ook niet op de gsm. Het gehoorde tekstje wordt niet gelogd. Wel gaat de opname naar de spraakdienst (ElevenLabs of OpenAI): vermeld dat in de privacyverklaring en teken een verwerkersovereenkomst.
- **Kosten**: elke controle is een betaald verzoek. Er geldt een limiet van 150 controles per medewerker per uur en opnames zijn maximaal 6 s (woord) of 12 s (zin).
- **Beperkingen**: dit controleert of de juiste woorden herkend worden, niet de klank per letter. Spraakherkenning is soms mild met een accent; een gemiste zin telt wel mee voor het verborgen niveau, maar verlaagt het woordniveau niet.
- **Testen zonder echte dienst**: `ELEVENLABS_API_URL=http://localhost:4010` laat de server een nep-dienst gebruiken.

## Beveiliging

- Logins worden ondertekend met `JARGO_SECRET`. Het voorbeeldgeheim uit een oude `.env.example` wordt geweigerd; te korte of zwakke geheimen ook.
- Te veel foute pogingen (wachtwoord of code) worden geblokkeerd: per account, per adres en in totaal.
- Wachtwoorden worden met bcrypt bewaard. De sessiecookie is `HttpOnly` en `Secure` zodra de site via HTTPS draait.
- Foto's die een bedrijf uploadt worden op de echte inhoud gecontroleerd (JPG/PNG/WebP), en foto-links mogen alleen van Wikimedia of de eigen uploads komen.
- Beveiligingsheaders op elke pagina (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, HSTS in productie).
- Nog niet gedaan, nodig voor een echte lancering: HTTPS-hosting, een gedeelde opslag voor de pogingen-teller bij meerdere servers, en een wachtwoord-vergeten-flow.

## Ontwerpkeuzes voor mensen die weinig met technologie werken

- Inloggen met één code, geen wachtwoord of e-mail. Kleine letters en spaties in de code mogen; verwarrende tekens (0/O, 1/I…) komen nooit voor in een code.
- Alles wat Nederlands is, kan je beluisteren (luidspreker-knop), en de stem leest woorden automatisch voor. De snelheid van de stem is instelbaar (traag/normaal/snel).
- Grote knoppen (minstens 56 px), grote tekst, één hoofdactie per scherm, icoon + woord in de tabbalk.
- De eerste oefening gebruikt geen lezen: luisteren en op een foto tikken.
- Trillen bij goed/fout, duidelijke kleuren, foutmeldingen in gewone taal ("Geen internet. Probeer het opnieuw.").
- Stoppen midden in een les bewaart wat je al deed.

## Belangrijke bestanden

- `web/src/lib/db/schema.ts` — database (bedrijven, medewerkers, lessen, woorden, fotobibliotheek, vertalingen, voortgang)
- `web/src/lib/images.ts` — fotobibliotheek + Wikimedia-zoeken
- `web/src/lib/rating.ts`, `web/src/lib/round.ts` — het verborgen niveau en het samenstellen van een ronde
- `web/src/lib/stt.ts`, `web/src/lib/speech-score.ts`, `web/src/app/api/worker/speech/route.ts` — spraakcontrole
- `mobile/src/components/exercises/` — de oefentypes (kiezen, koppelen, spellen, spreken …)
- `web/src/lib/ai.ts` — vertalingen via Claude (`claude-opus-5-5`, aanpasbaar met `JARGO_AI_MODEL`)
- `web/src/lib/processing.ts` — achtergrondtaak die foto's en vertalingen aanvult
- `web/src/app/api/worker/*` — API voor de app (inloggen met code, lessen, sessies, voortgang)
- `mobile/src/app/lesson/[id].tsx` — de oefenronde

## Online zetten (later)

- Database: zet `DATABASE_URL` (+ `DATABASE_AUTH_TOKEN`) naar een Turso-database. Er hoeft geen code te veranderen.
- Eigen foto's van bedrijven staan nu in `web/data/uploads`. Online heb je daarvoor opslag nodig (bv. S3/R2).
- App in de stores: `npx eas-cli build` (zie Expo-documentatie).
