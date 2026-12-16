//pôle 4
//Fonction `sauvegarderFinDePartie(results)` pour enregistrer une partie terminée et mettre à jour le `bestScore` de chaque joueur.
import Game from '../models/Game.js';
import Player from '../models/Player.js';

export async function sauvegarderFinDePartie(results, { totalRounds = null, roomCode = null } = {}) {
  if (!Array.isArray(results) || results.length === 0) return;

  try {
    const winnerObj = results.find((p) => p.isWinner);
    const winner = winnerObj ? winnerObj.name : null;

    const formattedPlayers = results.map((p) => ({
      name: p.name,
      score: p.score ?? 0,
      scoreBreakdown: p.scoreBreakdown ?? {},
      kills: p.kills ?? 0,
      deaths: p.deaths ?? 0,
      roundWins: p.roundWins ?? 0,
      augments: p.augments ?? [],
    }));

    // 1. Enregistrer la partie
    await Game.create({
        totalRounds,
        roomCode,
        players: formattedPlayers,
        winner,
    });

    // 2. Enregistrer chaque performance dans le classement arcade (chacune reçoit un _id unique)
    await Player.insertMany(
      formattedPlayers.map((p) => ({
        ...p,
        totalRounds,
      }))
    );

    //console.log('DEBUG results:', results);

    console.log('Partie sauvegardée en base de données !');
  } catch (err) {
    // si la bdd a un souci on ne fait pas crash le serveur
    console.error('Erreur lors de la sauvegarde de la partie :', err.message);
  }
}