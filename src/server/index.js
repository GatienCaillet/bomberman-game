import express from 'express';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { Server } from 'socket.io';
import { RoomManager } from './RoomManager.js';
import apiRoutes from '../api/routes.js';
import { connectDB } from '../db/connect.js';

const app = express();
//le client et les ressources (public/ et public/ressources)
app.use(express.static(join(import.meta.dirname, '../../public')));

// Pôle 4 : routes API (GET /api/scores)
app.use('/api', apiRoutes);

const httpServer = createServer(app);

//client mort après 10s max
//pour un bomberman t'es pas censé stagner
const io = new Server(httpServer, { pingInterval: 5000, pingTimeout: 5000 });
const rooms = new RoomManager(io);

const reply = (ack, result) => typeof ack === 'function' && ack(result);

//la partie principale....
io.on('connection', (socket) => {
  socket.on('room:create', (opts, ack) => reply(ack, rooms.createRoom(socket, opts)));
  socket.on('room:join', (opts, ack) => reply(ack, rooms.joinRoom(socket, opts)));
  socket.on('room:start', (_, ack) => reply(ack, rooms.startGame(socket)));
  socket.on('room:leave', () => rooms.leave(socket));

  socket.on('game:input', (input) => rooms.handleInput(socket, input));
  socket.on('game:augment', (augmentId) => rooms.handleAugment(socket, augmentId));

  //mesure de latence (chronomètre aller-retour de ack)
  socket.on('net:ping', (ack) => reply(ack, true));

  //fermeture d'onglet/perte réseau/timeout du heartbeat
  socket.on('disconnect', () => rooms.leave(socket));

  //retourner au lobby
  socket.on('room:lobby', (_, ack) => reply(ack, rooms.backToLobby(socket)));
});

// Pôle 4 : connexion à MongoDB
connectDB();

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => console.log(`http://localhost:${PORT}`));
