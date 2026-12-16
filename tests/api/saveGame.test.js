import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Game from '../../src/models/Game.js';
import Player from '../../src/models/Player.js';
import { sauvegarderFinDePartie } from '../../src/db/saveGame.js';

describe('sauvegarderFinDePartie', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('enregistre une partie à 3 joueurs et met à jour leurs meilleurs scores', async () => {
    const createMock = mock.method(Game, 'create', async (data) => data);
    const insertManyMock = mock.method(Player, 'insertMany', async (data) => data); //on ne mets plus à jour les données on les insèrt simplement

    const results = [
      { id: '1', name: 'j1', score: 150, kills: 4, deaths: 1, roundWins: 2, isWinner: true },
      { id: '2', name: 'j2', score: 80, kills: 2, deaths: 2, roundWins: 1, isWinner: false },
      { id: '3', name: 'j3', score: 40, kills: 0, deaths: 3, roundWins: 0, isWinner: false },
    ];

    await sauvegarderFinDePartie(results, { totalRounds: 3, roomCode: 'ABCD'});

    //vérifie la collection Game
    assert.equal(createMock.mock.callCount(), 1);
    assert.equal(createMock.mock.calls[0].arguments[0].winner, 'j1');
    assert.equal(createMock.mock.calls[0].arguments[0].totalRounds, 3);
    assert.equal(createMock.mock.calls[0].arguments[0].roomCode, 'ABCD');
    assert.equal(createMock.mock.calls[0].arguments[0].players.length, 3);

    //vérifie la collection Player
    assert.equal(insertManyMock.mock.callCount(), 1);
    assert.equal(insertManyMock.mock.calls[0].arguments[0].length, 3);
  });

  it('ne fait rien si la liste des résultats est vide', async () => {
    const createMock = mock.method(Game, 'create', async () => ({}));

    await sauvegarderFinDePartie([]);

    assert.equal(createMock.mock.callCount(), 0);
  });

  it('ne fait pas planter le serveur si MongoDB renvoie une erreur', async () => {
    mock.method(Game, 'create', async () => {
      throw new Error('Connexion perdue');
    });

    await assert.doesNotReject(() =>
      sauvegarderFinDePartie([{ id: '1', name: 'j1', score: 10, isWinner: true }])
    );
  });
});