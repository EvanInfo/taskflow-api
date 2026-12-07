require('dotenv').config({ quiet: true });
const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { WebSocketServer, WebSocket } = require('ws');
const tachesRouter = require('./routes/taches');

// sans secret, n'importe qui pourrait fabriquer un token valide : on refuse de démarrer
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET manquant dans le fichier .env (voir .env.example)');
  process.exit(1);
}

const app = express();
const serveur = http.createServer(app);
const wss = new WebSocketServer({ server: serveur });

function diffuser(evenement) {
  const message = JSON.stringify(evenement);
  let nb = 0;
  wss.clients.forEach((c) => {
    if (c.readyState === WebSocket.OPEN) {
      c.send(message);
      nb++;
    }
  });
  console.log(`[temps réel] ${evenement.type} -> diffusé à ${nb} client(s)`);
}

wss.on('connection', (ws) => {
  console.log(`[temps réel] client connecté (${wss.clients.size} au total)`);
  ws.on('close', () => console.log(`[temps réel] client déconnecté (${wss.clients.size} au total)`));
});

// les routes récupèrent diffuser() via req.app.locals
app.locals.diffuser = diffuser;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api', require('./routes/auth'));
app.use('/api/taches', tachesRouter);

app.use((req, res) => {
  res.status(404).json({ message: 'Route introuvable' });
});

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ message: status === 500 ? 'Erreur serveur' : 'Requête invalide' });
});

const PORT = process.env.PORT || 3000;
serveur.listen(PORT, () => {
  console.log(`API TaskFlow sur http://localhost:${PORT}`);
  console.log(`WebSocket prêt sur ws://localhost:${PORT}`);
});
