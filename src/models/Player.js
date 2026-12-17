// Schéma Mongoose pour les joueurs (Pôle 4)
import mongoose from 'mongoose';
//const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema(
    { 
        name: String,
        score: Number,
        totalRounds: Number,
        kills: Number,
        deaths: Number,
        roundWins: Number,
        augments: {
            type: [String],
            default: [],
        },
        scoreBreakdown: {
            type: Object,
            default: {}
        },
    },
    { timestamps: true }
);

export default mongoose.model('Player', playerSchema);