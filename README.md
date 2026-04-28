# Projet Contree Mobile

Projet web mobile-first de belote contree, en transition vers une V4 avec backend.

## Structure

- `index.html` : point d'entree de l'application
- `src/app.js` : logique de l'application et moteur de jeu
- `src/styles.css` : interface et styles
- `server/` : base API Express pour la V4
- `prisma/` : schema PostgreSQL et seed de la V4
- `docs/README.md` : documentation fonctionnelle du prototype
- `docs/V4-BACKEND.md` : documentation de la fondation backend

## Lancer

Ouvrir `index.html` directement, ou lancer un serveur local :

```bash
python3 -m http.server 4173
```

Puis ouvrir `http://localhost:4173`.

## V4 Backend Foundation

Une base serveur a ete ajoutee pour preparer :

- authentification
- persistance serveur
- wallet `cesterse`
- historique et stats
- support multi-jeux
- missions et back-office

### Scripts ajoutes

```bash
npm run dev:server
npm run start:server
npm run db:generate
npm run db:push
npm run db:seed
```

### Configuration

Copier `.env.example` en `.env`, puis adapter au besoin :

```bash
cp .env.example .env
```

### Important

La fondation backend est en place, mais le front n'est pas encore entierement branche dessus.
L'application continue donc a fonctionner en mode local actuel, pendant qu'on migre progressivement vers les API.

## Deploiement Netlify

Le projet est pret pour Netlify avec le fichier `netlify.toml`.

### Methode la plus simple

1. Creer un depot GitHub et y pousser ce projet.
2. Aller sur [Netlify](https://www.netlify.com/) et cliquer sur `Add new site`.
3. Choisir `Import an existing project`.
4. Connecter GitHub puis selectionner le depot.
5. Verifier les parametres :
   - `Base directory` : laisser vide
   - `Build command` : laisser vide
   - `Publish directory` : `.`
6. Lancer le deploiement.
7. Recuperer l'URL publique Netlify et l'envoyer a votre ami.

### Alternative rapide

Vous pouvez aussi glisser-deposer directement le dossier du projet dans Netlify, mais la methode GitHub est plus fiable pour les mises a jour futures.
