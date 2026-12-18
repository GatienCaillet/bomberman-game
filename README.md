# Grenoble Bomber

Jeu multijoueur inspiré de Bomberman (jusqu'à 4 joueurs), développé en Node.js, Express, Socket.io et MongoDB.

## Équipe : 
* Pôle 1 (UI/UX & Assets) Ziyang GU,
* Pôle 2 (Rendu Canvas & Contrôles) Zemiao HU,
* Pôle 3 (Moteur de jeu & Tests) Gatien CAILLET,
* Pôle 4 (Base de données & API) Tasnim ZAHOUANI,
* Pôle 5 (Serveur & Socket.io) Rachel PERETTI
  
## Prérequis

- **Node.js** (v20+ recommandé, ES Modules activés)
- **MongoDB** : accès à la base **MongoDB Atlas** du projet *(ou un serveur MongoDB Community local ; optionnel pour tester uniquement le jeu, car le serveur démarre même sans base de données)*
- **.env** : fichier de configuration contenant les variables d'environnement (ex: PORT, MONGODB_URI)

## Installation et lancement

1. Installer les dépendances : `npm install`
2. Créer un fichier `.env` à la racine du projet :
```env
(identifiants transmis séparément)
MONGODB_URI=mongodb+srv://<utilisateur>:<mot_de_passe>@<cluster>.mongodb.net/<nom_bdd>
```
- `npm start` lance le serveur sur http://localhost:{process.env.PORT} ou http://localhost:3000.
- `npm test` teste `tests/gamestate/` et `tests/api/saveGame.test.js`.
- `npm run test:db` exécute `scripts/test-db.js` pour tester la connexion à MongoDB avec des données factices.
- Le jeu peut se jouer sur un même réseau via `[IP de la machine hôte]:3000` ou en utilisant un forwarder tel que `ngrok`.

## Architecture

Deux programmes séparés qui ne se parlent que par socket.io et HTTP (classement) :
le **serveur** (`src/`) applique toutes les règles, le **client** (`public/`) affiche l'état reçu et envoie les touches.

```mermaid
flowchart TB
    subgraph client["Navigateur · public/"]
        html["index.html<br/><small>page + style.css</small>"]
        score["scoreboard.html<br/><small>classement + fetch</small>"]
        main["main.js<br/><small>UI, clavier, boucle</small>"]
        render["render.js<br/><small>dessine le jeu</small>"]
        net["NetworkClient.js<br/><small>client socket.io</small>"]
        assets["assets.js<br/><small>chemins d'images</small>"]
        html --> main
        html -.-> score
        main --> render
        main --> net
        render --> assets
    end

    subgraph serveur["Serveur Node · src/"]
        index["server/index.js<br/><small>Express + socket.io</small>"]
        rooms["RoomManager.js<br/><small>salons + boucle 50 ms</small>"]
        game["game/GameState.js<br/><small>règles du jeu</small>"]
        api["api/routes.js<br/><small>GET /api/scores</small>"]
        db["db/ & models/<br/><small>connect, saveGame, Game, Player</small>"]
        tests["tests/<br/><small>npm test</small>"]
        index --> rooms
        index --> api
        index --> db
        rooms --> game
        rooms --> db
        api --> db
        tests --> game
        tests --> db
    end

    mongo[("MongoDB")]

    net <-- "socket.io" --> index
    score <-- "HTTP" --> api
    db <--> mongo
```

## Moteur de jeu

Toutes les règles sont dans `src/game/GameState.js`, sans aucune dépendance au réseau ni au navigateur. Chaque fonction prend un état et renvoie un nouvel état (l'ancien n'est jamais modifié), ce qui rend le moteur facile à tester et à brancher sur le serveur.

- **API** : `createGame`, `addPlayer`, `removePlayer`, `startGame`, `setInput`, `tick`, `chooseAugment`, `clearEvents`, `returnToLobby`, plus `applyAction` qui regroupe tout derrière un seul point d'entrée pour le serveur.
- **Phases** : `lobby` → `playing` → `scoreboard` → `augment` → `playing` → … → `gameOver`. Le nombre de manches est choisi à la création de la partie.
- **Carte** : générée au hasard à partir d'une graine (bâtiments, commerces, végétation, puis cônes et poubelles destructibles). La génération vérifie que toutes les rues restent reliées et garde les coins de départ libres. Les tests peuvent aussi donner une carte fixe en texte (`#` mur, `o` obstacle, `.` rue).
- **Déplacement libre** : les joueurs ne sont pas bloqués sur la grille. Ils ont une hitbox carrée, et une aide aux virages les recentre dans l'allée quand ils tournent un peu trop tôt ou trop tard. La bombe est posée sur la case qui contient le centre du joueur.
- **Bombes et flammes** : mèche de 2,5 s, explosions en croix arrêtées par les murs et les obstacles, réactions en chaîne. Un obstacle détruit peut libérer un bonus (bombe +1, flamme +1, vitesse, coeur).
- **Augments** : entre deux manches, chaque joueur choisit un augment parmi 3 tirés au hasard (Vitalité, Pyromane, Colosse, Flammes perforantes, Big Bang…). Ils sont gardés jusqu'à la fin de la partie, avec des malus plafonnés pour rester jouables.
- **Score arcade** : chaque action rapporte ou coûte des points tout de suite (coup porté +500, obstacle +50, bonus +200, coeur perdu -300, élimination -500), puis un bonus de place est ajouté en fin de manche (3000 / 2000 / 1000 / 0). Le score peut être négatif, et un joueur parti en cours de manche n'a pas de bonus de place.
- **Événements** : le moteur note ce qui s'est passé pendant le tick (`bombPlaced`, `bombExploded`, `playerDied`, `pointsScored`…). Le client s'en sert pour les sons, les animations et l'historique des points du HUD.
- **Hasard reproductible** : tout le hasard passe par la graine de la partie, donc une même graine donne toujours la même carte et les mêmes tirages, ce qui permet d'écrire des tests exacts.

### Tests

`npm test` lance environ 140 tests (`node --test`, sans librairie) répartis par thème dans `tests/gamestate/` : lobby, carte, déplacement, bombes, manches et score, augments, et `applyAction`. Ils vérifient aussi que le moteur ne modifie jamais l'état reçu. GitHub Actions les relance à chaque push sur `master` et à chaque pull request.

## Réseau

Le serveur ne reçoit que les intentions des clients (direction, poser une bombe) et toutes les règles sont dans `GameState.js`. Le code réseau fait le lien entre les sockets et ces règles.

- **Salons** `RoomManager.js`: création et accès par code à 4 lettres, 2 à 4 joueurs, pseudos uniques par salon, l'hôte lance la partie.
- **Retour au lobby**: à la fin d'une partie, l'hôte ramène tout le monde dans le même salon pour rejouer.
- **Boucle de jeu**: un tick toutes les 50ms fait avancer la partie puis diffuse l'état à tout le salon. Le temps réellement écoulé est plafonné à 250 ms, pour que le jeu ralentisse au lieu de téléporter les joueurs si le serveur rame.
- **Déconnexions**: un client silencieux est détecté en ~10 s. En partie, le joueur est éliminé. L'hôte est transmis au suivant, et le salon est supprimé quand il est vide. Il n'y a pas de reconnexion.
- **Client réseau** `NetworkClient.js`: module partagé, seul à utiliser socket.io côté navigateur. Il expose des actions (`createRoom`, `joinRoom`, `startGame`, `backToLobby`, `sendDirection`, `placeBomb`, `chooseAugment`, `ping`) et trois callbacks (`onState`, `onEvent`, `onStatus`).

## Base de données et classement (scoreboard)

Les parties terminées sont enregistrées dans MongoDB via Mongoose et consultables sur une page de classement dédiée. Si MongoDB n'est pas lancé, le serveur démarre et le jeu fonctionne normalement sans sauvegarde.

- **Modèles Mongoose** (`src/models/`) : `Game` archive chaque partie complète (nombre de manches, vainqueur, liste des joueurs) et `Player` stocke les performances individuelles utilisées pour le classement (score, kills/morts, manches gagnées, détail des points `scoreBreakdown` et `augments` choisis entre les manches).
- **Sauvegarde** (`src/db/saveGame.js`) : en fin de partie, `sauvegarderFinDePartie` enregistre automatiquement la partie et les scores de chaque joueur dans les deux collections.
- **API REST** (`src/api/routes.js`) : `GET /api/scores` renvoie le Top 10 des meilleurs scores triés par ordre décroissant, avec un filtre optionnel par mode (`?rounds=1`, `2`, `3`, `5` ou `8`).
- **Classement** (`public/scoreboard.html`) : `public/scoreboard.html` : accessible depuis le menu principal, la page interroge `/api/scores` pour afficher le Top 10 filtrable par onglets, avec une ligne dépliable (`+` / `−`) sous chaque joueur pour voir le détail du score (`obstacles`, `coups +`, `coups -`, `bonus`) et ses `augments`.
- **Tests** : `npm test` exécute aussi les tests de sauvegarde (`test/api/saveGame`), et `npm run test:db` (`scripts/test-db`) permet de tester directement la connexion à MongoDB en injectant de fausses données.



* 2026, Université Grenoble Alpes
