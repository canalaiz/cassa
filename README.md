# Cassa — Gestione Cassa AI

App PWA client-side per la gestione della cassa tramite Google Sheets.

## Prerequisiti

- Node.js 18+

## Setup

```bash
npm install
```

Copia `.env.example` → `.env` e inserisci il `VITE_GOOGLE_CLIENT_ID` ottenuto da Google Cloud Console.

## Sviluppo locale

```bash
# Dev server (porta 5173)
npm run dev

# Build produzione
npm run build

# Preview build (porta 4173) — usa questo per testare la PWA
npm run preview
```

> **Nota:** per testare la PWA serve `npm run preview` (non `npm run dev`), perché solo preview serve i file statici della build (`manifest.webmanifest`, `sw.js`).

## Deploy su GitHub Pages

Il workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) fa build e deploy a ogni push su `main` (o a mano da Actions → Run workflow). L'app viene pubblicata su `https://<utente>.github.io/<repo>/`: il percorso base è passato alla build con `--base=/<repo>/`, mentre in locale resta `/`.

Configurazione una tantum del repo:

1. **Settings → Pages → Source**: `GitHub Actions`
2. **Settings → Secrets and variables → Actions → Variables**: creare `VITE_GOOGLE_CLIENT_ID` (non è un segreto: finisce comunque nel bundle JS)
3. In Google Cloud Console aggiungere `https://<utente>.github.io` alle Authorized JavaScript origins (solo l'origine, senza percorso)

## Google OAuth

- **Client ID**: configurato in `.env` (`VITE_GOOGLE_CLIENT_ID`)
- **Flow**: implicit (popup) — frontend-only
- **Scopes**: `spreadsheets` + `drive.readonly`
- **Origini autorizzate**: in Google Cloud Console → Credentials → Authorized JavaScript origins aggiungere ogni origine da cui si usa l'app (es. `http://localhost:4173` per la preview locale)

## PWA

- Installabile su Android (Chrome/Edge)
- Service worker con caching offline (HTML, JS, CSS, icone)
- Cache Google API con scadenza 24h
- Aggiornamento automatico (`autoUpdate`)
- Bottone "Installa app" nella schermata login quando disponibile

## Struttura

```
src/
├── App.tsx                      # Router (history API) + auth state
├── hooks/
│   ├── usePWAInstall.ts         # Hook per installazione PWA
│   └── useStringList.ts         # Lista stringhe editabile (Persone/Causali)
├── components/
│   ├── BackupSection.tsx        # Export/import impostazioni (JSON)
│   ├── GoogleLogin.tsx          # Login Google (OAuth implicit flow)
│   ├── GoogleLogout.tsx         # Logout Google
│   ├── Header.tsx               # Barra in alto + ingranaggio impostazioni
│   ├── Modal.tsx                # Modale base (×, overlay, Esc)
│   ├── RiepilogoMensile.tsx     # Contenuto del riepilogo mensile
│   └── StringListSection.tsx    # Sezione editor per liste (Persone/Causali)
├── pages/
│   ├── SettingsPage.tsx         # Foglio attivo, persone, causali, logout
│   ├── ExtractionPage.tsx       # Estrazione mensile + lista movimenti
│   └── NewMovementPage.tsx      # Nuovo movimento / modifica
└── lib/
    ├── active-sheet.ts          # Foglio attivo (spreadsheet + tab)
    ├── causali.ts               # Causali ricorrenti (chip nel form)
    ├── extract.ts               # Estrazione mensile dal foglio + riepilogo
    ├── format.ts                # Formattazione importi in euro (it-IT)
    ├── google-api.ts            # Fetch per gli endpoint REST di Google
    ├── google-drive.ts          # Drive: elenco spreadsheet
    ├── google-sheets.ts         # Sheets: lettura/scrittura celle
    ├── google-user.ts           # Profilo utente (userinfo)
    ├── persone.ts               # Attori (localStorage)
    ├── settings-backup.ts       # Backup impostazioni: serializza, valida, applica
    ├── storage.ts               # Accesso safe a localStorage
    └── tipologie.ts             # Tipologie movimento + default
```
