require('dotenv').config({ quiet: true });
const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { WebSocketServer, WebSocket } = require('ws');
const tachesRouter = require('./routes/taches');
const { lireToken } = require('./middlewares/auth');

// sans secret, n'importe qui pourrait fabriquer un token valide : on refuse de démarrer
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET manquant dans le fichier .env (voir .env.example)');
  process.exit(1);
}

const app = express();
const serveur = http.createServer(app);
// Le téléphone se connecte sur ws://<ip>:3000?token=<jwt> (un WebSocket ne peut pas envoyer
// d'en-tête Authorization depuis tous les clients). Sans token valide, la connexion est refusée (401).
const wss = new WebSocketServer({
  server: serveur,
  verifyClient: (info, accepter) => {
    const token = new URL(info.req.url, 'http://localhost').searchParams.get('token');
    const utilisateurId = lireToken(token);
    if (!utilisateurId) return accepter(false, 401, 'Token manquant ou invalide');
    info.req.utilisateurId = utilisateurId;
    accepter(true);
  },
});

// envoie l'événement seulement aux appareils de l'utilisateur concerné
function diffuser(utilisateurId, evenement) {
  const message = JSON.stringify(evenement);
  let nb = 0;
  wss.clients.forEach((c) => {
    if (c.readyState === WebSocket.OPEN && c.utilisateurId === utilisateurId) {
      c.send(message);
      nb++;
    }
  });
  console.log(`[temps réel] ${evenement.type} -> diffusé à ${nb} appareil(s) de l'utilisateur ${utilisateurId}`);
}

wss.on('connection', (ws, req) => {
  ws.utilisateurId = req.utilisateurId;
  console.log(`[temps réel] utilisateur ${ws.utilisateurId} connecté (${wss.clients.size} client(s) au total)`);
  ws.on('close', () => console.log(`[temps réel] utilisateur ${ws.utilisateurId} déconnecté (${wss.clients.size} client(s) au total)`));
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
