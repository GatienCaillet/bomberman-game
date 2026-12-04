// Schéma Mongoose pour les parties (Pôle 4)
import mongoose from 'mongoose';

//const mongoose = require('mongoose');

const gameSchema = mongoose.Schema({ 
    roomName: String,
    players: [
        {
        name : String,
        score: Number,
        },
    ],
    winner: String,
    duration: Number,
}, { timestamps: true });

export default mongoose.model('Game', gameSchema);