require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const tachesRouter = require('./routes/taches');

const app = express();

app.use(cors());
app.use(express.json());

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
app.listen(PORT, () => console.log(`API TaskFlow sur http://localhost:${PORT}`));
