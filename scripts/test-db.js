import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDB } from '../src/db/connect.js';
import { sauvegarderFinDePartie } from '../src/db/saveGame.js';
import Player from '../src/models/Player.js';
import Game from '../src/models/Game.js';

const TEST_PLAYERS = ['__test_j1__', '__test_j2__', '__test_j3__', '__test_j4__'];

async function runIntegrationTest() {
  try {
    console.log('1. Test de connexion MongoDB...');
    await connectDB();
    assert.equal(mongoose.connection.readyState, 1, 'MongoDB devrait être connecté');
    console.log('✔ Connecté à la base :', mongoose.connection.name);

    console.log('2. Test sauvegarde partie à 2 joueurs (mode 3 rounds)...');
    await sauvegarderFinDePartie(
      [
        { id: '1', name: TEST_PLAYERS[0], score: 10, kills: 3, deaths: 1, roundWins: 2, isWinner: true },
        { id: '2', name: TEST_PLAYERS[1], score: 4, kills: 1, deaths: 2, roundWins: 1, isWinner: false },
      ],
      { totalRounds: 3, roomCode: 'TEST1' }
    );

    console.log('3. Test sauvegarde partie à 3 joueurs (nouvelle entrée arcade pour j1)...');
    await sauvegarderFinDePartie(
    [
      { id: '1', name: TEST_PLAYERS[0], score: 2, kills: 0, deaths: 3, roundWins: 0, isWinner: false }, // inférieur à 10 -> doit rester à 10
      { id: '2', name: TEST_PLAYERS[1], score: 15, kills: 4, deaths: 1, roundWins: 2, isWinner: true }, // supérieur à 4 -> doit passer à 15
      { id: '3', name: TEST_PLAYERS[2], score: 8, kills: 2, deaths: 2, roundWins: 1, isWinner: false },
    ],
    { totalRounds: 3, roomCode: 'TEST2' }
  );

    console.log('4. Test sauvegarde partie à 4 joueurs (mode 5 rounds)...');
    await sauvegarderFinDePartie(
    [
      { id: '1', name: TEST_PLAYERS[0], score: 6, kills: 1, deaths: 3, roundWins: 0, isWinner: false },
      { id: '2', name: TEST_PLAYERS[1], score: 12, kills: 3, deaths: 2, roundWins: 1, isWinner: false },
      { id: '3', name: TEST_PLAYERS[2], score: 20, kills: 6, deaths: 1, roundWins: 3, isWinner: true }, 
      { id: '4', name: TEST_PLAYERS[3], score: 5, kills: 1, deaths: 4, roundWins: 1, isWinner: false },
    ],
    { totalRounds: 5, roomCode: 'TEST3' }
  );

    console.log('5. Vérification des parties enregistrées (collection Game)...');
    const savedGames = await Game.find({ 'players.name': { $in: TEST_PLAYERS } });
    assert.equal(savedGames.length, 3, '3 parties devraient être enregistrées');
    const playerCounts = savedGames.map((g) => g.players.length).sort();
    assert.deepEqual(playerCounts, [2, 3, 4], 'Les parties de 2, 3 et 4 joueurs doivent toutes être présentes');
    console.log('✔ Les 3 parties (2, 3 et 4 joueurs) sont bien en base.');

    console.log('6. Vérification du classement (scoreboard)...');
    const scoreboard = await Player.find({ name: { $in: TEST_PLAYERS } })
      .sort({ score: -1 })
      .limit(10)
      .lean();

    console.table(
      scoreboard.map((p) => ({ 
        pseudo: p.name, 
        score: p.score,
        rounds: p.totalRounds,
        kills: p.kills,
      }))
    );

    // 2 + 3 + 4 = 9 entrées individuelles (chaque partie crée sa propre ligne avec son _id)
    assert.equal(scoreboard.length, 9, 'Les 9 participations arcade doivent exister en base');
    assert.equal(scoreboard[0].name, TEST_PLAYERS[2], 'Le meilleur score (20) doit être en 1ère position');
    assert.equal(scoreboard[0].score, 20);
    assert.equal(scoreboard[0].totalRounds, 5);
    assert.equal(scoreboard[scoreboard.length - 1].score, 2, 'Le plus petit score (2) doit être en dernier');

    console.log('✔ Scoreboard arcade (insertMany + tri par score décroissant) validé !');
  } finally {
    if (mongoose.connection.readyState === 1) {
    console.log('7. Nettoyage des données de test...');
    await Player.deleteMany({ name: { $in: TEST_PLAYERS } });
    await Game.deleteMany({ 'players.name': { $in: TEST_PLAYERS } });
    await mongoose.disconnect();
    console.log('✔ Nettoyage terminé et connexion fermée.');
    }
  }
}

runIntegrationTest().catch((err) => {
  console.error('❌ Échec du test d’intégration :', err);
  process.exit(1);
});