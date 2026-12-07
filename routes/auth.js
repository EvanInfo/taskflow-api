const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { verifierToken } = require('../middlewares/auth');

const router = express.Router();

const TOURS_BCRYPT = 10;
const DUREE_TOKEN = '7d';

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 8 caractères minimum, dont au moins une majuscule et un chiffre
const REGEX_MOT_DE_PASSE = /^(?=.*[A-Z])(?=.*\d).{8,}$/;

function creerToken(utilisateur) {
  return jwt.sign({ id: utilisateur.id }, process.env.JWT_SECRET, { expiresIn: DUREE_TOKEN });
}

// ce qu'on renvoie au téléphone : jamais le mot de passe, même haché
function publier(utilisateur) {
  return { id: utilisateur.id, nom: utilisateur.nom, email: utilisateur.email };
}

router.post('/inscription', async (req, res) => {
  const { nom, email, mot_de_passe } = req.body || {};

  if (typeof nom !== 'string' || nom.trim() === ''
    || typeof email !== 'string' || typeof mot_de_passe !== 'string') {
    return res.status(400).json({ message: 'Champs manquants' });
  }

  const emailPropre = email.trim().toLowerCase();
  if (!REGEX_EMAIL.test(emailPropre)) {
    return res.status(400).json({ message: 'Email invalide' });
  }
  if (!REGEX_MOT_DE_PASSE.test(mot_de_passe)) {
    return res.status(400).json({ message: 'Mot de passe trop faible : 8 caractères minimum, dont une majuscule et un chiffre' });
  }

  const [existants] = await pool.execute('SELECT id FROM utilisateurs WHERE email = ?', [emailPropre]);
  if (existants.length > 0) {
    return res.status(409).json({ message: 'Cet email est déjà utilisé' });
  }

  const hash = await bcrypt.hash(mot_de_passe, TOURS_BCRYPT);

  let resultat;
  try {
    [resultat] = await pool.execute(
      'INSERT INTO utilisateurs (nom, email, mot_de_passe) VALUES (?, ?, ?)',
      [nom.trim(), emailPropre, hash]
    );
  } catch (err) {
    // deux inscriptions simultanées avec le même email : la contrainte UNIQUE bloque la seconde
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    }
    throw err;
  }

  const utilisateur = { id: resultat.insertId, nom: nom.trim(), email: emailPropre };
  res.status(201).json({ token: creerToken(utilisateur), utilisateur });
});

router.post('/connexion', async (req, res) => {
  const { email, mot_de_passe } = req.body || {};

  if (typeof email !== 'string' || typeof mot_de_passe !== 'string') {
    return res.status(400).json({ message: 'Champs manquants' });
  }

  const [lignes] = await pool.execute(
    'SELECT id, nom, email, mot_de_passe FROM utilisateurs WHERE email = ?',
    [email.trim().toLowerCase()]
  );
  const utilisateur = lignes[0];

  // même réponse si l'email n'existe pas ou si le mot de passe est faux :
  // on ne veut pas indiquer quels emails ont un compte
  const valide = utilisateur && await bcrypt.compare(mot_de_passe, utilisateur.mot_de_passe);
  if (!valide) {
    return res.status(401).json({ message: 'Identifiants invalides' });
  }

  res.json({ token: creerToken(utilisateur), utilisateur: publier(utilisateur) });
});

// infos de l'utilisateur connecté (écran Profil de l'appli)
router.get('/profil', verifierToken, async (req, res) => {
  const [lignes] = await pool.execute('SELECT id, nom, email FROM utilisateurs WHERE id = ?', [req.utilisateurId]);
  if (!lignes[0]) {
    // token encore valide mais compte supprimé entre-temps
    return res.status(401).json({ message: 'Token manquant ou invalide' });
  }
  res.json(lignes[0]);
});

module.exports = router;
