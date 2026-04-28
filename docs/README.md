# Contrée Mobile V2 / V4 Foundation

Prototype web mobile-first de belote contrée jouable contre trois bots.

## Contenu

- Partie en `701` points.
- Règles de belote contrée à 4 joueurs, sans annonces.
- Enchères avec passe, contrat couleur, contre et surcontre.
- Jeu de la carte avec fourniture, coupe et surcoupe.
- Calcul de score en mode officiel `points faits + points demandés`.
- Belote/rebelote automatique.
- Table de jeu V2 avec 4 joueurs mieux mis en scène autour du tapis.
- Animations visuelles sur les poses de cartes et les prises de pli.
- Ambiance sonore légère en WebAudio, activable/coupable dans l'interface.
- Ecran de connexion local pour structurer l'entrée dans l'application.
- Ecran d'accueil avec menu `Jouer / Mon compte / Configurer`.
- Espace `Mon compte` persistant avec avatar, pseudo, prénom, mail, pays, ville, historique et stats.
- Espace `Configurer` limité à la langue et à des connexions sociales simulées.
- Monnaie virtuelle `cesterse` avec crédit initial, bonus quotidien et tables à mise.
- Fondation V4 backend avec schema de donnees, API et preparation multi-jeux.

## Lancer la V2

Depuis ce dossier, ouvrir `index.html` dans un navigateur moderne, ou lancer un petit serveur local:

```bash
python3 -m http.server 4173
```

Puis ouvrir `http://localhost:4173`.

## Hypothèses de cette V2

- La variante `Sans Atout / Tout Atout` n'est pas incluse.
- La comptabilisation choisie est `points faits + points demandés`.
- Les bots utilisent une heuristique simple de prise et de jeu de carte.
- La connexion est locale et simulée, sans backend ni persistance serveur.
- La persistance utilise `localStorage` sur l'appareil.
- Les gains de table sont calculés sur la base de `66%` du total de la table, partagés entre les deux gagnants.
- L'interface est pensée pour un format mobile web; elle peut ensuite servir de base à un packaging hybride ou natif.
- La migration serveur est amorcee mais pas encore entierement branchee dans le front.
