const jwt = require('jsonwebtoken');

// renvoie l'id de l'utilisateur si le token est valide (signature + expiration), null sinon
function lireToken(token) {
  if (!token) return null;
  try {
    const contenu = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    return contenu.id ?? null;
  } catch {
    return null;
  }
}

// À placer devant les routes protégées : attend l'en-tête "Authorization: Bearer <token>"
// et met l'id de l'utilisateur connecté dans req.utilisateurId
function verifierToken(req, res, next) {
  const [type, token] = (req.headers.authorization || '').split(' ');
  const utilisateurId = type === 'Bearer' ? lireToken(token) : null;

  if (!utilisateurId) {
    return res.status(401).json({ message: 'Token manquant ou invalide' });
  }
  req.utilisateurId = utilisateurId;
  next();
}

module.exports = { verifierToken, lireToken };
