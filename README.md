# Grenoble Bomber

Jeu multijoueur inspiré de Bomberman (jusqu'à 4 joueurs), développé en Node.js, Express, Socket.io et MongoDB.

## Équipe : 
Pôle 1 (UI/UX & Assets) Ziyang GU,
Pôle 2 (Rendu Canvas & Contrôles) Zemiao HU,
Pôle 3 (Moteur de jeu & Tests) Gatien CAILLET,
Pôle 4 (Base de données & API) Tasnim ZAHOUANI,
Pôle 5 (Serveur & Socket.io) Rachel PERETTI
## Prérequis

- **Node.js** (v20+ recommandé, ES Modules activés)
- **MongoDB Community Server** installé et lancé en arrière-plan *(optionnel pour tester uniquement le front-end : le serveur démarre même si MongoDB est éteint)*

- **.env** : fichier de configuration contenant les variables d'environnement (ex: PORT, MONGODB_URI)

## Installation et lancement
- `npm start` lance le serveur sur http://localhost:{process.env.PORT} ou http://localhost:3000.
- `npm test` teste `src/game/GameState.js`.

## Architecture

Deux programmes séparés qui ne se parlent que par socket.io :
le **serveur** (`src/`) applique toutes les règles, le **client** (`public/`) affiche l'état reçu et envoie les touches.

```mermaid
flowchart TB
    subgraph client["Navigateur · public/"]
        html["index.html<br/><small>page + style.css</small>"]
        main["main.js<br/><small>UI, clavier, boucle</small>"]
        render["render.js<br/><small>dessine le jeu</small>"]
        net["NetworkClient.js<br/><small>client socket.io</small>"]
        assets["assets.js<br/><small>chemins d'images</small>"]
        html --> main
        main --> render
        main --> net
        render --> assets
    end

    subgraph serveur["Serveur Node · src/"]
        index["server/index.js<br/><small>Express + socket.io</small>"]
        rooms["RoomManager.js<br/><small>salons + boucle 50 ms</small>"]
        game["game/GameState.js<br/><small>règles du jeu</small>"]
        tests["tests/<br/><small>npm test</small>"]
        index --> rooms
        rooms --> game
        tests --> game
    end

    net <-- "socket.io" --> index
```

## Réseau

Le serveur ne reçoit que les intentions des clients (direction, poser une bombe) et toutes les règles sont dans `GameState.js`. Le code réseau fait le lien entre les sockets et ces règles.

- **Salons** `RoomManager.js`: création et accès par code à 4 lettres, 2 à 4 joueurs, pseudos uniques par salon, l'hôte lance la partie.
- **Retour au lobby**: à la fin d'une partie, l'hôte ramène tout le monde dans le même salon pour rejouer.
- **Boucle de jeu**: un tick toutes les 50ms fait avancer la partie puis diffuse l'état à tout le salon. Le temps réellement écoulé est plafonné à 250 ms, pour que le jeu ralentisse au lieu de téléporter les joueurs si le serveur rame.
- **Déconnexions**: un client silencieux est détecté en ~10 s. En partie, le joueur est éliminé. L'hôte est transmis au suivant, et le salon est supprimé quand il est vide. Il n'y a pas de reconnexion.
- **Client réseau** `NetworkClient.js`: module partagé, seul à utiliser socket.io côté navigateur. Il expose des actions (`createRoom`, `joinRoom`, `startGame`, `backToLobby`, `sendDirection`, `placeBomb`, `chooseAugment`, `ping`) et trois callbacks (`onState`, `onEvent`, `onStatus`).
  
2026