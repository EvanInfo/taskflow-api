const express = require('express');
const pool = require('../db');

const router = express.Router();

router.get('/', async (req, res) => {
  const [taches] = await pool.execute(
    `SELECT t.id, t.titre, t.terminee, t.utilisateur_id, t.categorie_id, c.nom AS categorie
       FROM taches t
       LEFT JOIN categories c ON c.id = t.categorie_id
      ORDER BY t.id`
  );
  res.json(taches);
});

router.get('/:id', async (req, res) => {
  const [taches] = await pool.execute(
    `SELECT t.id, t.titre, t.description, t.terminee, t.utilisateur_id, t.categorie_id, c.nom AS categorie
       FROM taches t
       LEFT JOIN categories c ON c.id = t.categorie_id
      WHERE t.id = ?`,
    [req.params.id]
  );
  if (taches.length === 0) {
    return res.status(404).json({ message: 'Tâche introuvable' });
  }
  res.json(taches[0]);
});

router.post('/', async (req, res) => {
  const { titre, description, categorie_id, utilisateur_id } = req.body || {};

  if (typeof titre !== 'string' || titre.trim() === '' || !utilisateur_id) {
    return res.status(400).json({ message: 'Champs manquants' });
  }

  const [resultat] = await pool.execute(
    'INSERT INTO taches (titre, description, categorie_id, utilisateur_id) VALUES (?, ?, ?, ?)',
    [titre.trim(), description ?? null, categorie_id ?? null, utilisateur_id]
  );
  res.status(201).json({ id: resultat.insertId, titre: titre.trim() });
});

router.put('/:id', async (req, res) => {
  const { titre, description, terminee, categorie_id } = req.body || {};

  if (terminee !== undefined && typeof terminee !== 'boolean') {
    return res.status(400).json({ message: 'terminee doit être true ou false' });
  }

  const [resultat] = await pool.execute(
    `UPDATE taches
        SET titre        = COALESCE(?, titre),
            description  = COALESCE(?, description),
            terminee     = COALESCE(?, terminee),
            categorie_id = COALESCE(?, categorie_id)
      WHERE id = ?`,
    [titre ?? null, description ?? null, terminee ?? null, categorie_id ?? null, req.params.id]
  );
  if (resultat.affectedRows === 0) {
    return res.status(404).json({ message: 'Tâche introuvable' });
  }
  res.json({ message: 'Tâche mise à jour' });
});

router.delete('/:id', async (req, res) => {
  const [resultat] = await pool.execute('DELETE FROM taches WHERE id = ?', [req.params.id]);
  if (resultat.affectedRows === 0) {
    return res.status(404).json({ message: 'Tâche introuvable' });
  }
  res.json({ message: 'Tâche supprimée' });
});

module.exports = router;
