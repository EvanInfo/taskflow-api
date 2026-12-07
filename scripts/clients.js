// Simule deux téléphones connectés au WebSocket de l'API.
// Lancer l'API, puis : node scripts/clients.js
// et faire un POST / PUT / DELETE (Postman ou l'appli) pour voir les messages arriver.
const WebSocket = require('ws');

const URL = process.argv[2] || `ws://localhost:${process.env.PORT || 3000}`;

['téléphone A', 'téléphone B'].forEach((nom) => {
  const ws = new WebSocket(URL);
  ws.on('open', () => console.log(`[${nom}] connecté à ${URL}`));
  ws.on('message', (data) => console.log(`[${nom}] reçu : ${data}`));
  ws.on('close', () => console.log(`[${nom}] déconnecté`));
  ws.on('error', (err) => console.log(`[${nom}] erreur : ${err.message}`));
});
