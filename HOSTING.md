# Jargo online zetten

| Adres | Wat | Waar |
| --- | --- | --- |
| `https://admindashboard.jargo.be` | Dashboard voor bedrijven **en** de server/API (`web/`) | Vercel, database bij Turso, foto's en audio in Vercel Blob |
| `https://app.jargo.be` | Leer-app voor medewerkers, webversie (`mobile/`) | GitHub Pages, gebouwd door `.github/workflows/app-pages.yml` |

De app praat met de server op `https://admindashboard.jargo.be`.

## 1. Database bij Turso

1. Maak een gratis account op https://turso.tech en maak een database, regio **Frankfurt** (of een andere in Europa).
2. Noteer de **database-URL** (`libsql://….turso.io`) en maak een **token** aan.
3. Zet de tabellen klaar, één keer vanaf je eigen computer (PowerShell, in de map `web`):

   ```powershell
   $env:DATABASE_URL="libsql://jouw-db.turso.io"
   $env:DATABASE_AUTH_TOKEN="jouw-token"
   npx drizzle-kit push
   ```

   Doe dit opnieuw als het databaseschema in de code verandert.

## 2. Dashboard en server bij Vercel

1. Maak een account op https://vercel.com met je GitHub-account en kies **Add New > Project** > `jargo-application`.
2. Zet **Root Directory** op `web`. De rest laat je staan.
3. Zet bij **Environment Variables**:

   | Naam | Waarde |
   | --- | --- |
   | `JARGO_SECRET` | 64 willekeurige tekens, bv. uit `openssl rand -hex 32`. Niet dezelfde als op je computer. |
   | `DATABASE_URL` | de Turso-URL uit stap 1 |
   | `DATABASE_AUTH_TOKEN` | het Turso-token uit stap 1 |
   | `OPENROUTER_API_KEY` of `GROQ_API_KEY` | voor vertalingen (Ollama werkt niet online) |
   | `GROQ_API_KEY` / `ELEVENLABS_API_KEY` | voor de spreekoefeningen (optioneel) |
   | `PIXABAY_API_KEY` | voor foto's (optioneel) |

4. Klik **Deploy**.
5. Ga in het project naar **Storage > Create > Blob**, maak een store en koppel die aan het project. Vercel zet dan zelf `BLOB_READ_WRITE_TOKEN`. Klik daarna bij **Deployments** op **Redeploy**.
6. Ga naar **Settings > Domains**, voeg `admindashboard.jargo.be` toe. Vercel toont welk DNS-record nodig is.

## 3. DNS bij Easyhost

Voor `admindashboard.jargo.be`:

1. Verwijder de 4 A-records naar `185.199.108–111.153` (dat is GitHub Pages).
2. Voeg het record toe dat Vercel toont (meestal een **CNAME** naar `….vercel-dns-….com`, of een A-record).

Voor `app.jargo.be` blijven de 4 A-records naar GitHub Pages staan.

## 4. App bij GitHub Pages

1. In GitHub: **Settings > Pages > Build and deployment > Source**: kies **GitHub Actions**.
2. Zet bij **Custom domain** `app.jargo.be`, klik **Save**, en zet **Enforce HTTPS** aan zodra dat kan.
3. De app wordt gebouwd en geplaatst bij elke push naar `main` die iets in `mobile/` verandert. Handmatig: **Actions > App online (app.jargo.be) > Run workflow**.

## Goed om te weten

- **Gratis plan van Vercel** (Hobby) is alleen voor niet-commercieel gebruik. Zodra bedrijven betalen voor Jargo heb je **Vercel Pro** nodig (± $20 per maand).
- **Foto's**: max 4 MB per upload (Vercel aanvaardt max 4,5 MB per verzoek).
- **Opnames** (`npm run audio:import`): met `BLOB_READ_WRITE_TOKEN`, `DATABASE_URL` en `DATABASE_AUTH_TOKEN` in `web/.env.local` gaan de bestanden meteen naar Vercel Blob en de online database.
- **Bestaande gegevens** op je computer (`web/data/jargo.db`, foto's) worden niet vanzelf overgezet: online begin je met een lege database.
- **Pogingen-teller** (tegen wachtwoorden raden) staat in het geheugen van één serverproces. Op Vercel draaien soms meerdere processen, dus de rem is daar zwakker. Voor een echte lancering hoort die in een gedeelde opslag (bv. Upstash Redis).
