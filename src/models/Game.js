// Schéma Mongoose pour les parties (Pôle 4)
import mongoose from 'mongoose';

//const mongoose = require('mongoose');

const gameSchema = new mongoose.Schema(
    { 
        totalRounds: Number,
        roomName: String,
        players: [
            {
            name : String,
            score: Number,
            kills: Number,
            deaths: Number,
            roundWins: Number,
            augments: [String],
            scoreBreakdown: {
                type: Object,
                default: {}
                },
            },
        ],
        winner: String,
        //duration: Number,
    }, 
    { timestamps: true }
);

export default mongoose.model('Game', gameSchema);