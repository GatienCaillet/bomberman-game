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

    console.log('2. Test sauvegarde partie à 2 joueurs...');
    await sauvegarderFinDePartie([
      { id: '1', name: TEST_PLAYERS[0], score: 10, isWinner: true },
      { id: '2', name: TEST_PLAYERS[1], score: 4, isWinner: false },
    ]);

    console.log('3. Test sauvegarde partie à 3 joueurs (et baisse de score pour j1)...');
    await sauvegarderFinDePartie([
      { id: '1', name: TEST_PLAYERS[0], score: 2, isWinner: false }, // inférieur à 10 -> doit rester à 10
      { id: '2', name: TEST_PLAYERS[1], score: 15, isWinner: true }, // supérieur à 4 -> doit passer à 15
      { id: '3', name: TEST_PLAYERS[2], score: 8, isWinner: false },
    ]);

    console.log('4. Test sauvegarde partie à 4 joueurs...');
    await sauvegarderFinDePartie([
      { id: '1', name: TEST_PLAYERS[0], score: 6, isWinner: false },
      { id: '2', name: TEST_PLAYERS[1], score: 12, isWinner: false },
      { id: '3', name: TEST_PLAYERS[2], score: 20, isWinner: true }, // nouveau record global
      { id: '4', name: TEST_PLAYERS[3], score: 5, isWinner: false },
    ]);

    console.log('5. Vérification des parties enregistrées...');
    const savedGames = await Game.find({ 'players.name': { $in: TEST_PLAYERS } });
    assert.equal(savedGames.length, 3, '3 parties devraient être enregistrées');
    const playerCounts = savedGames.map((g) => g.players.length).sort();
    assert.deepEqual(playerCounts, [2, 3, 4], 'Les parties de 2, 3 et 4 joueurs doivent toutes être présentes');
    console.log('✔ Les 3 parties (2, 3 et 4 joueurs) sont bien en base.');

    console.log('6. Vérification du classement (scoreboard)...');
    const scoreboard = await Player.find({ name: { $in: TEST_PLAYERS } })
      .sort({ bestScore: -1 })
      .limit(10)
      .lean();

    console.table(scoreboard.map((p) => ({ pseudo: p.name, bestScore: p.bestScore })));

    assert.equal(scoreboard.length, 4, 'Les 4 joueurs doivent exister en base');
    assert.deepEqual(
      scoreboard.map((p) => ({ name: p.name, bestScore: p.bestScore })),
      [
        { name: TEST_PLAYERS[2], bestScore: 20 },
        { name: TEST_PLAYERS[1], bestScore: 15 },
        { name: TEST_PLAYERS[0], bestScore: 10 },
        { name: TEST_PLAYERS[3], bestScore: 5 },
      ],
      'Le scoreboard doit être trié par bestScore décroissant sans écraser un meilleur score'
    );
    console.log('✔ Scoreboard et conservation des meilleurs scores ($max) validés !');
  } finally {
    console.log('7. Nettoyage des données de test...');
    await Player.deleteMany({ name: { $in: TEST_PLAYERS } });
    await Game.deleteMany({ 'players.name': { $in: TEST_PLAYERS } });
    await mongoose.disconnect();
    console.log('✔ Nettoyage terminé et connexion fermée.');
  }
}

runIntegrationTest().catch((err) => {
  console.error('❌ Échec du test d’intégration :', err);
  process.exit(1);
});