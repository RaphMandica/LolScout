# LoL Scout — ARK EN CIEL

Outil de scouting amateur pour League of Legends (EUW). Recherche parmi 426 équipes, fiches roster, analyse matchup contre **ARK EN CIEL**, avec stats Riot API (sans scraping OP.GG).

## Prérequis

- Node.js 20+
- [Clé API Riot](https://developer.riotgames.com/) (`RIOT_API_KEY`)
## Installation locale

```bash
npm install
cp .env.example .env.local
# Éditer .env.local : RIOT_API_KEY, ADMIN_SECRET
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

**Clé Riot :** les clés de développement expirent **toutes les 24 h**. Si les stats ne se chargent plus, régénère la clé sur [developer.riotgames.com](https://developer.riotgames.com/) et mets à jour `RIOT_API_KEY` dans `.env`, puis redémarre `npm run dev`.

### Mettre à jour les équipes

Après modification de `scout_lol.html` ou `OP.GG Tournois.xlsx` :

```bash
npm run extract-opgg       # Riot ID depuis l'Excel OP.GG
npm run clean-teams        # teams.json = 39 équipes, ~193 joueurs (dernier tournoi uniquement)
npm run validate-riot      # optionnel — cache API (~5 min, arrête npm run dev avant)
```

En une fois : `npm run extract-opgg && npm run clean-teams`

`data/teams.json` ne contient plus que les équipes du **95 KOF#6 3031 Mai** : 5 Riot ID par équipe, pas d'historique multi-tournois. L'archive complète (426 équipes) est sauvegardée une fois dans `data/teams-archive-full.json`.

## Variables d'environnement

| Variable | Description |
|----------|-------------|
| `RIOT_API_KEY` | Clé Riot Developer (obligatoire pour sync stats) |
| `ADMIN_SECRET` | Mot de passe page `/admin/notes` |

Le cache des stats Riot est stocké dans `.cache/riot/` (TTL 24 h, fichiers JSON locaux).

## Fonctionnalités

- **/** — Recherche d'équipe adverse
- **/team/[slug]** — Fiche équipe (roster, tournois, OP.GG)
- **/matchup?opponent=slug** — Analyse ARK EN CIEL vs adverse (bans, picks, menaces)
- **/admin/notes** — Notes manuelles (one-tricks tournoi, etc.)

Sur la page matchup, cliquer **Sync stats Riot** pour charger mastery + 20 dernières ranked solo/duo.

## Déploiement Vercel

1. Pousser le repo sur GitHub.
2. Importer le projet dans [Vercel](https://vercel.com).
3. Ajouter les variables d'environnement (`RIOT_API_KEY`, `ADMIN_SECRET`).
4. Région recommandée : **Paris (cdg1)** ou **Frankfurt**.

### Notes sur Vercel

- Sans Redis : le cache `.cache/riot/` et les **notes manuelles** (`data/manual-notes.json`) ne persistent pas entre les invocations serverless. Chaque sync refait les appels Riot ; pour un usage intensif en prod, privilégiez l’**usage local** (`npm run dev` / `npm start` sur votre machine).

```bash
npm run build
```

## Conformité Riot

Ce projet utilise l'API Riot Games. LoL Scout **n'est pas approuvé** par Riot Games et ne reflète pas leurs opinions.

Enregistrez votre produit sur le [Developer Portal](https://developer.riotgames.com/) avant usage public.

## Structure

```
app/           Pages et routes API
components/    UI React
config/        Équipe maison ARK EN CIEL
data/          teams.json, overrides Riot ID
lib/           Riot client, matchup, cache
scripts/       extract-teams.mjs
scout_lol.html Archive source des données
```
