# V4 Backend Foundation

Cette V4 pose un socle serveur pour transformer le prototype front en produit reel.

## Objectifs de cette base

- sortir du `localStorage` pour les donnees critiques
- securiser l'economie `cesterse`
- preparer plusieurs jeux et plusieurs modes
- ouvrir la voie au multijoueur, aux missions et au back-office

## Structure ajoutee

- `server/` : API Express
- `prisma/` : schema PostgreSQL et seed
- `src/config/runtime.js` : configuration frontend pour future bascule API
- `src/services/api-client.js` : client HTTP minimal

## API V1 preparee

- `GET /health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/catalog/bootstrap`
- `GET /api/me/profile`
- `PATCH /api/me/profile`
- `GET /api/me/wallet`
- `GET /api/me/stats`
- `GET /api/me/history`

## Mode d'auth actuel

Pour aller vite, l'API est preparee en mode dev avec un header `x-dev-user-id`.
Cela permet de brancher progressivement le front avant d'installer une vraie auth par session ou JWT.

## Modele de donnees

Le schema Prisma a ete pense pour la suite :

- `User`, `Profile`, `UserSettings`, `Session`
- `Wallet`, `WalletTransaction`
- `PlayerStats`
- `GameDefinition`, `GameMode`
- `Match`, `MatchParticipant`
- `MissionDefinition`, `MissionProgress`

Ce choix permet d'ajouter ensuite :

- classements
- recompenses
- saisons
- events
- autres modes comme belote
- back-office admin

## Etape suivante recommandee

Brancher d'abord :

1. inscription / connexion
2. profil
3. wallet
4. historique

Puis deplacer progressivement le calcul economique et la creation de match vers le serveur.
