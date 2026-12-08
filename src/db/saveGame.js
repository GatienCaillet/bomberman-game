//pôle 4
//Fonction `sauvegarderFinDePartie(results)` pour enregistrer une partie terminée et mettre à jour le `bestScore` de chaque joueur.
import Game from '../models/Game.js';
import Player from '../models/Player.js';

export async function sauvegarderFinDePartie(results) {
  if (!Array.isArray(results) || results.length === 0) return;

  try {
    const winnerObj = results.find((p) => p.isWinner);
    const winner = winnerObj ? winnerObj.name : null;

    // 1. Enregistrer la partie
    await Game.create({
      players: results.map((p) => ({
        name: p.name,
        score: p.score,
      })),
      winner,
    });

    // 2. Créer ou mettre à jour le bestScore de chaque joueur
    for (const p of results) {
      await Player.findOneAndUpdate(
        { name: p.name },
        { $max: { bestScore: p.score } },
        { upsert: true, returnDocument: 'after' }
      );
    }

    console.log('DEBUG results:', results);

    console.log('Partie sauvegardée en base de données !');
  } catch (err) {
    // On évite de faire crasher le serveur de jeu si la BDD a un souci
    console.error('Erreur lors de la sauvegarde de la partie :', err.message);
  }
}