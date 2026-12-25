# Kasa

Application personnelle de suivi de budget et de dépenses en FCFA (XAF), reconstruite avec Next.js 16 (App Router, TypeScript), React 19 et Vercel Blob en accès privé.

Aucun compte n’est pré-rempli avec des données fictives. Chaque utilisateur crée son compte, s’identifie et démarre avec un espace vierge à `0 FCFA`, synchronisé entre ses appareils.

## Fonctionnalités

- **Authentification réelle** : création de compte (nom, e-mail, mot de passe) et connexion avec hachage `scrypt` et cookie de session signé `HttpOnly`.
- **Accueil épuré** : solde total net, revenus, dépenses, flux net du mois, liste des comptes (Espèces, Banque, MTN MoMo, Orange Money) et 5 dernières opérations.
- **Configuration rapide** : définition des soldes de départ actuels et du budget mensuel global en une seule étape.
- **Opérations** : dépenses, revenus, transferts avec frais optionnels, notes, justificatifs photo (compressés côté client et stockés dans Vercel Blob privé), filtres, recherche et export CSV protégé contre l’injection de formules.
- **Planification** : budgets mensuels (global et par catégorie avec copie du mois précédent), factures récurrentes, objectifs d’épargne et suivi des prêts/dettes avec liens cliquables (`tel:` / `mailto:`).
- **Analyses** : graphique revenus/dépenses sur 6 mois, répartition par catégorie, flux par compte et version imprimable.
- **Paramètres** : modification du nom affiché, langue (`Français` / `English`), thème (`Système` / `Clair` / `Sombre`), gestion des comptes et catégories, export/import JSON, réinitialisation à `0 FCFA` et suppression définitive du compte.

## Architecture

- `src/app/` : App Router Next.js (`page.tsx`, `layout.tsx`, `privacy/page.tsx`, `terms/page.tsx`, `not-found.tsx`, `api/**`).
- `src/components/` : interface client (`AuthScreen`, `KasaApp`, `SettingsView`, `Dialogs`, `Charts`, `Modal`).
- `src/lib/` : logique comptable, validation, dictionnaires FR/EN, icônes SVG inline, sessions signées et adaptateur de stockage privé (`store.ts`).
- `tests/kasa.test.ts` : tests unitaires, tests du cycle de vie authentification/stockage, parité i18n et vérifications statiques anti-slop.

## Développement local

```bash
npm install
npm run dev
```

Sans `BLOB_READ_WRITE_TOKEN`, un stockage en mémoire est utilisé automatiquement en local uniquement. En production sur Vercel, `BLOB_READ_WRITE_TOKEN` et `SESSION_SECRET` sont obligatoires.

## Vérifications

```bash
npm run typecheck
npm test
npm run build
```

## Déploiement

Le dépôt est connecté à Vercel (projet `kasa`, région `cdg1`, Node.js 22) avec un store Vercel Blob privé et la variable sensible `SESSION_SECRET`. Chaque push sur `main` déclenche le workflow GitHub Actions et un déploiement Vercel.

Lien en ligne : https://kasa-fcfa.vercel.app
