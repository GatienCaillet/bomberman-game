// Routes Express comme GET /api/scores (Pôle 4) 
import express from 'express';
import Player from '../models/Player.js';

const router = express.Router(); // Crée un "mini-serveur" 


// Route GET /api/scores
router.get('/scores', (req, res) => {
  const filter = req.query.rounds ? { totalRounds: Number(req.query.rounds) } : {};
  //pour avoir la possibilité de filtrer entre différent types de rounds
  Player.find(filter)
    .sort({ score: -1 })
    .limit(10)
    .then((topJoueurs) => {
      res.json(topJoueurs);
    })
    .catch((err) => {
      console.error("Erreur de base de données :", err);
      res.status(500).json({ erreur: "Impossible de récupérer les scores" });
    });
});


export default router;