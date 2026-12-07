const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const pool = require('../db');
const { verifierToken } = require('../middlewares/auth');

const router = express.Router();

// toutes les routes de ce fichier demandent un token valide
router.use(verifierToken);

const DOSSIER_UPLOADS = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(DOSSIER_UPLOADS, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: DOSSIER_UPLOADS,
    filename: (req, file, cb) => {
      const extension = path.extname(file.originalname) || '.jpg';
      cb(null, `tache-${req.params.id}-${Date.now()}${extension}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 Mo
  fileFilter: (req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
});

// multer.single() mais avec des messages d'erreur lisibles pour l'appli
function recevoirPhoto(req, res, next) {
  upload.single('photo')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ message: 'Photo trop lourde (5 Mo maximum)' });
      }
      return res.status(400).json({ message: 'Envoi de la photo invalide' });
    }
    next(err);
  });
}

function supprimerFichier(photoUrl) {
  fs.rm(path.join(DOSSIER_UPLOADS, path.basename(photoUrl)), { force: true }, () => {});
}

const SELECT_TACHE = `
  SELECT t.id, t.titre, t.description, t.terminee, t.utilisateur_id, t.categorie_id, c.nom AS categorie,
         t.latitude, t.longitude, t.adresse, t.photo_url, t.date_echeance
    FROM taches t
    LEFT JOIN categories c ON c.id = t.categorie_id`;

// ne trouve la tâche que si elle appartient à l'utilisateur : la tâche d'un autre donne un 404,
// comme ça on ne révèle même pas qu'elle existe
async function trouverTache(id, utilisateurId) {
  const [taches] = await pool.execute(`${SELECT_TACHE} WHERE t.id = ? AND t.utilisateur_id = ?`, [id, utilisateurId]);
  return taches[0];
}

function positionInvalide(latitude, longitude) {
  if (latitude == null && longitude == null) return false;
  return typeof latitude !== 'number' || typeof longitude !== 'number'
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180;
}

// renvoie null si pas d'échéance, une Date sinon
function lireEcheance(valeur) {
  if (valeur === undefined || valeur === null || valeur === '') return null;
  const date = new Date(valeur);
  return Number.isNaN(date.getTime()) ? 'invalide' : date;
}

router.get('/', async (req, res) => {
  const [taches] = await pool.execute(`${SELECT_TACHE} WHERE t.utilisateur_id = ? ORDER BY t.id`, [req.utilisateurId]);
  res.json(taches);
});

router.get('/:id', async (req, res) => {
  const tache = await trouverTache(req.params.id, req.utilisateurId);
  if (!tache) {
    return res.status(404).json({ message: 'Tâche introuvable' });
  }
  res.json(tache);
});

router.post('/', async (req, res) => {
  // utilisateur_id ne vient plus du body (on pourrait y mettre n'importe qui) mais du token
  const { titre, description, categorie_id, latitude, longitude, adresse, date_echeance } = req.body || {};

  if (typeof titre !== 'string' || titre.trim() === '') {
    return res.status(400).json({ message: 'Champs manquants' });
  }
  if (positionInvalide(latitude, longitude)) {
    return res.status(400).json({ message: 'Position invalide' });
  }
  const echeance = lireEcheance(date_echeance);
  if (echeance === 'invalide') {
    return res.status(400).json({ message: "Date d'échéance invalide" });
  }

  const [resultat] = await pool.execute(
    `INSERT INTO taches (titre, description, categorie_id, utilisateur_id, latitude, longitude, adresse, date_echeance)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [titre.trim(), description ?? null, categorie_id ?? null, req.utilisateurId,
      latitude ?? null, longitude ?? null, adresse ?? null, echeance]
  );

  const tache = await trouverTache(resultat.insertId, req.utilisateurId);
  req.app.locals.diffuser(req.utilisateurId, { type: 'tache_creee', tache });
  res.status(201).json(tache);
});

router.put('/:id', async (req, res) => {
  const { titre, description, terminee, categorie_id, latitude, longitude, adresse, date_echeance } = req.body || {};

  if (terminee !== undefined && typeof terminee !== 'boolean') {
    return res.status(400).json({ message: 'terminee doit être true ou false' });
  }
  if (positionInvalide(latitude, longitude)) {
    return res.status(400).json({ message: 'Position invalide' });
  }
  const echeance = lireEcheance(date_echeance);
  if (echeance === 'invalide') {
    return res.status(400).json({ message: "Date d'échéance invalide" });
  }

  const [resultat] = await pool.execute(
    `UPDATE taches
        SET titre         = COALESCE(?, titre),
            description   = COALESCE(?, description),
            terminee      = COALESCE(?, terminee),
            categorie_id  = COALESCE(?, categorie_id),
            latitude      = COALESCE(?, latitude),
            longitude     = COALESCE(?, longitude),
            adresse       = COALESCE(?, adresse),
            date_echeance = COALESCE(?, date_echeance)
      WHERE id = ? AND utilisateur_id = ?`,
    [titre ?? null, description ?? null, terminee ?? null, categorie_id ?? null,
      latitude ?? null, longitude ?? null, adresse ?? null, echeance, req.params.id, req.utilisateurId]
  );
  if (resultat.affectedRows === 0) {
    return res.status(404).json({ message: 'Tâche introuvable' });
  }

  const tache = await trouverTache(req.params.id, req.utilisateurId);
  req.app.locals.diffuser(req.utilisateurId, { type: 'tache_modifiee', tache });
  res.json({ message: 'Tâche mise à jour', tache });
});

router.delete('/:id', async (req, res) => {
  const tache = await trouverTache(req.params.id, req.utilisateurId);
  if (!tache) {
    return res.status(404).json({ message: 'Tâche introuvable' });
  }

  await pool.execute('DELETE FROM taches WHERE id = ? AND utilisateur_id = ?', [tache.id, req.utilisateurId]);
  if (tache.photo_url) supprimerFichier(tache.photo_url);

  req.app.locals.diffuser(req.utilisateurId, { type: 'tache_supprimee', tache: { id: tache.id } });
  res.json({ message: 'Tâche supprimée' });
});

router.post('/:id/photo', recevoirPhoto, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Aucune image reçue (champ « photo »)' });
  }

  const ancienne = await trouverTache(req.params.id, req.utilisateurId);
  if (!ancienne) {
    supprimerFichier(req.file.filename);
    return res.status(404).json({ message: 'Tâche introuvable' });
  }

  const photo_url = `/uploads/${req.file.filename}`;
  await pool.execute('UPDATE taches SET photo_url = ? WHERE id = ? AND utilisateur_id = ?', [photo_url, ancienne.id, req.utilisateurId]);
  if (ancienne.photo_url) supprimerFichier(ancienne.photo_url);

  const tache = await trouverTache(ancienne.id, req.utilisateurId);
  req.app.locals.diffuser(req.utilisateurId, { type: 'tache_modifiee', tache });
  res.status(201).json({ photo_url, taille: req.file.size });
});

module.exports = router;
