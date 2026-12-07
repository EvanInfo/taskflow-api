// Simule deux téléphones du même utilisateur connectés au WebSocket de l'API.
// Lancer l'API, récupérer un token (POST /api/connexion), puis :
//   node scripts/clients.js <token>
// et faire un POST / PUT / DELETE avec ce même token (Postman ou l'appli) pour voir les messages arriver.
// Les tâches des autres utilisateurs ne doivent jamais apparaître ici.
const WebSocket = require('ws');

const token = process.argv[2];
if (!token) {
  console.log('Usage : node scripts/clients.js <token> [ws://localhost:3000]');
  process.exit(1);
}
const URL = `${process.argv[3] || `ws://localhost:${process.env.PORT || 3000}`}?token=${token}`;

['téléphone A', 'téléphone B'].forEach((nom) => {
  const ws = new WebSocket(URL);
  ws.on('open', () => console.log(`[${nom}] connecté`));
  ws.on('message', (data) => console.log(`[${nom}] reçu : ${data}`));
  ws.on('close', () => console.log(`[${nom}] déconnecté`));
  ws.on('error', (err) => console.log(`[${nom}] erreur : ${err.message}`));
});
