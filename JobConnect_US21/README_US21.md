# US-21 — Accepter ou refuser une candidature reçue (Entreprise)

- **Endpoint :** `PATCH /api/candidatures/:id/statut` (JWT + rôle `entreprise`, statut `acceptee` ou `refusee`)
- **Test :** `api/tests/us21.test.js` (`npm test` dans `api/`)
- **Frontend Angular :** `dossier-candidat` avec boutons *Accepter la candidature* et *Refuser la candidature*
- **Branche Git conseillée :** `feat/us21`
- **Commit :** `feat(US-21): acceptation et refus d'une candidature (API + Angular)`
